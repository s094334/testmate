import { createRoute, z, type RouteHandler } from '@hono/zod-openapi'
import { and, eq, exists, isNull, sql } from 'drizzle-orm'
import { createDb, insertWhere, isNotNullViolation } from '../db'
import {
  reportIssueAttachments,
  reportIssues,
  reportSubmissionAttachments,
  reportSubmissions,
  testReports,
} from '../db/schema'
import { requireAuth, requireRole, type AuthEnv } from '../http/auth'
import { fail, ok } from '../http/response'
import { engagementSchema } from './lib/engagement'
import { conflictOf, runTransition, transitions } from './lib/machine'
import { findParties, sideOf } from './lib/parties'
import { contentOf, stopUnless, type ReportContent } from './lib/report'

export const submitReportRoute = createRoute({
  method: 'post',
  path: '/engagements/{id}/submit-report',
  middleware: [requireAuth, requireRole('tester')] as const,
  request: {
    params: z.object({ id: z.uuid({ error: '合作 id 格式錯誤' }) }),
  },
  responses: {
    200: {
      description:
        'TESTING → SUBMITTED；送出的是最後一次儲存的草稿，另存一份快照；review_due_at 為專案 end_date 當天結束與 3 天後兩者中較晚者',
      content: {
        'application/json': {
          schema: z.object({ data: engagementSchema, error: z.null() }),
        },
      },
    },
    400: {
      description:
        'VALIDATION_FAILED（id 不是 UUID）；REPORT_INCOMPLETE（必填沒填，details 列出每一項）',
    },
    401: { description: 'UNAUTHENTICATED（未登入或 session 過期）' },
    403: {
      description:
        'FORBIDDEN（不是測試人員、不是這筆合作的測試人員，或 Origin 不是本站）',
    },
    404: { description: 'NOT_FOUND（合作不存在）' },
    409: {
      description:
        'INVALID_STATE（狀態不是 TESTING，或草稿在檢查後又被儲存）；REPORT_OVERDUE（已過 report_due_at，負責人還沒延期）',
    },
  },
})

const pad = (n: number) => String(n).padStart(2, '0')

// What 送出 needs, as the page marks 必填, plus a file on every issue as
// API.md 35 asks. The field paths are those of PUT .../report
function missingOf(content: ReportContent) {
  const missing: { field: string; message: string }[] = []
  const need = (filled: unknown, field: string, message: string) => {
    if (!filled) missing.push({ field, message })
  }

  need(content.environment, 'environment', '請填寫測試環境')
  need(content.results.length > 0, 'results', '請至少新增一筆測試結果')
  content.results.forEach((result, i) => {
    const row = `測試結果 ${pad(i + 1)}`
    need(result.title, `results[${i}].title`, `${row}：請填寫測試項目`)
    need(result.steps, `results[${i}].steps`, `${row}：請填寫詳細步驟`)
    need(
      result.actual_result,
      `results[${i}].actual_result`,
      `${row}：請填寫結果`
    )
    need(result.result, `results[${i}].result`, `${row}：請選擇通過與否`)
    need(
      result.result !== 'fail' || result.issue_nos.length > 0,
      `results[${i}].issue_nos`,
      `${row}：不通過要填相關 bug`
    )
  })
  content.issues.forEach((issue, i) => {
    const bug = `BUG ${pad(issue.no)}`
    if (issue.type === 'localization') {
      need(
        issue.screen_location,
        `issues[${i}].screen_location`,
        `${bug}：請填寫位置（頁面）`
      )
      need(
        issue.original_text,
        `issues[${i}].original_text`,
        `${bug}：請填寫原文`
      )
      need(
        issue.language_issue_type,
        `issues[${i}].language_issue_type`,
        `${bug}：請選擇問題類型`
      )
      need(
        issue.suggested_text,
        `issues[${i}].suggested_text`,
        `${bug}：請填寫建議修改`
      )
    } else {
      need(issue.title, `issues[${i}].title`, `${bug}：請填寫標題`)
      need(issue.environment, `issues[${i}].environment`, `${bug}：請填寫環境`)
      need(issue.steps, `issues[${i}].steps`, `${bug}：請填寫內容`)
    }
    need(
      issue.attachments.length > 0,
      `issues[${i}].attachment_ids`,
      `${bug}：請至少上傳一個截圖或錄影`
    )
  })
  return missing
}

export const submitReport: RouteHandler<
  typeof submitReportRoute,
  AuthEnv
> = async (c) => {
  const { id } = c.req.valid('param')
  const db = createDb(c.env)
  const userId = c.get('user').id

  // The same checks runTransition makes, first, so a report that cannot be
  // sent anyway says why before it is checked for 必填
  const parties = await findParties(db, id)
  if (!parties) {
    return fail(c, 404, 'NOT_FOUND', '找不到這筆合作')
  }
  if (sideOf(parties, userId) !== 'tester') {
    return fail(c, 403, 'FORBIDDEN', '沒有權限')
  }
  const conflict = conflictOf(
    transitions.submitReport,
    parties.engagement,
    new Date()
  )
  if (conflict) return fail(c, 409, conflict.code, conflict.message)

  // What is sent is the draft as last saved; the page saves just before
  const [report] = await db
    .select({
      id: testReports.id,
      status: testReports.status,
      environment: testReports.environment,
      savedAt: testReports.savedAt,
    })
    .from(testReports)
    .where(eq(testReports.engagementId, id))
  if (report?.status === 'submitted') {
    return fail(c, 409, 'INVALID_STATE', '這筆合作目前不能送出報告')
  }

  const content: ReportContent = report
    ? await contentOf(db, report)
    : { environment: null, results: [], issues: [] }
  const missing = missingOf(content)
  if (!report || missing.length > 0) {
    return fail(
      c,
      400,
      'REPORT_INCOMPLETE',
      `還有 ${missing.length} 個項目沒有完成`,
      missing
    )
  }

  const submissionId = crypto.randomUUID()

  try {
    const result = await runTransition(
      db,
      {
        ...transitions.submitReport,
        alsoWrite: ({ db, now, happened }) => [
          // The draft read above is still the one there: a save in between
          // changes saved_at
          stopUnless(
            db,
            sql`not ${happened} or ${exists(
              db
                .select({ id: testReports.id })
                .from(testReports)
                .where(
                  and(
                    eq(testReports.id, report.id),
                    eq(testReports.status, 'draft'),
                    report.savedAt
                      ? eq(testReports.savedAt, report.savedAt)
                      : isNull(testReports.savedAt)
                  )
                )
            )}`
          ),
          db
            .update(testReports)
            .set({ status: 'submitted', updatedAt: now })
            .where(and(eq(testReports.id, report.id), happened)),
          insertWhere(
            db,
            reportSubmissions,
            {
              id: submissionId,
              reportId: report.id,
              no: sql`(select coalesce(max(${reportSubmissions.no}), 0) + 1 from ${reportSubmissions} where ${reportSubmissions.reportId} = ${report.id})`,
              content: JSON.stringify(content),
              submittedAt: now,
            },
            happened
          ),
          // The files the snapshot shows, which are the draft's as read
          // above: stopUnless holds the draft unchanged
          db
            .insert(reportSubmissionAttachments)
            .select(
              sql`select distinct ${submissionId}, ${reportIssueAttachments.attachmentId} from ${reportIssueAttachments} inner join ${reportIssues} on ${reportIssues.id} = ${reportIssueAttachments.issueId} where ${reportIssues.reportId} = ${report.id} and ${happened}`
            ),
        ],
      },
      id,
      userId
    )

    if ('error' in result) {
      const { status, code, message } = result.error
      return fail(c, status, code, message)
    }

    // TODO: email the owner that the report is in (phase 4 notifier); there is no mailer yet

    return ok(c, result.engagement)
  } catch (err) {
    if (isNotNullViolation(err, testReports.engagementId)) {
      return fail(
        c,
        409,
        'INVALID_STATE',
        '報告剛在別的地方儲存過，請重新整理後再試'
      )
    }
    throw err
  }
}
