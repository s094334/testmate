import { createRoute, z, type RouteHandler } from '@hono/zod-openapi'
import { and, eq, exists, inArray, isNull } from 'drizzle-orm'
import {
  createDb,
  insertRows,
  insertWhere,
  isNotNullViolation,
  isUniqueViolation,
  saveTogether,
} from '../db'
import {
  attachments,
  engagements,
  issueFrequencies,
  issueSeverities,
  issueTypes,
  languageIssueTypes,
  reportIssueAttachments,
  reportIssues,
  reportResultIssues,
  reportResults,
  resultOutcomes,
  testReports,
} from '../db/schema'
import { requireAuth, requireRole, type AuthEnv } from '../http/auth'
import { fail, ok } from '../http/response'
import { findParties, sideOf } from './lib/parties'
import { findDraft, stopUnless, testReportSchema } from './lib/report'

// A draft may leave any text empty; '' and spaces are saved as null.
// Sending (API.md 35) is what checks the fields a type needs
const optionalText = (max: number, message: string) =>
  z
    .string({ error: message })
    .trim()
    .max(max, message)
    .nullish()
    .transform((value) => value || null)

const issueLabel = (no: number) => `BUG ${String(no).padStart(2, '0')}`

// The limits keep a whole save within D1's 50 queries per Worker invocation
// on the free plan: at most 4 + 8 + 10 + 4 inserts for results, issues,
// their links and files, besides the reads before and after
const saveReportBody = z
  .object(
    {
      environment: optionalText(200, '測試環境最多 200 字'),
      results: z
        .array(
          z.object(
            {
              // Made by the frontend when the row is added, so it stays the
              // same from the first save on
              id: z.uuid({ error: '測試結果 id 格式錯誤' }),
              title: optionalText(100, '測試項目最多 100 字'),
              steps: optionalText(2000, '詳細步驟最多 2,000 字'),
              actual_result: optionalText(2000, '結果最多 2,000 字'),
              result: z
                .enum(resultOutcomes, { error: '通過與否格式錯誤' })
                .nullish()
                .transform((value) => value ?? null),
              issue_nos: z
                .array(z.int({ error: '相關 bug 格式錯誤' }), {
                  error: '相關 bug 格式錯誤',
                })
                .max(10, '每筆測試結果最多 10 個相關 bug')
                .default([]),
            },
            { error: '測試結果格式錯誤' }
          ),
          { error: '測試結果格式錯誤' }
        )
        .max(50, '測試結果最多 50 筆')
        .default([]),
      issues: z
        .array(
          z.object(
            {
              no: z
                .int({ error: 'bug 編號格式錯誤' })
                .min(1, 'bug 編號格式錯誤')
                .max(9999, 'bug 編號格式錯誤'),
              type: z.enum(issueTypes, { error: '請選擇類型' }),
              severity: z.enum(issueSeverities, { error: '請選擇嚴重度' }),
              frequency: z.enum(issueFrequencies, { error: '請選擇頻率' }),
              title: optionalText(100, '標題最多 100 字'),
              environment: optionalText(200, '環境最多 200 字'),
              steps: optionalText(5000, '內容最多 5,000 字'),
              screen_location: optionalText(200, '位置最多 200 字'),
              original_text: optionalText(2000, '原文最多 2,000 字'),
              language_issue_type: z
                .enum(languageIssueTypes, { error: '請選擇問題類型' })
                .nullish()
                .transform((value) => value ?? null),
              suggested_text: optionalText(2000, '建議修改最多 2,000 字'),
              attachment_ids: z
                .array(z.uuid({ error: '附件 id 格式錯誤' }), {
                  error: '附件格式錯誤',
                })
                .max(10, '每個 bug 最多 10 個附件')
                .default([]),
            },
            { error: 'bug 格式錯誤' }
          ),
          { error: 'bug 格式錯誤' }
        )
        .max(50, 'bug 最多 50 個')
        .default([]),
    },
    { error: '請求格式錯誤' }
  )
  .superRefine((body, ctx) => {
    const resultIds = new Set<string>()
    body.results.forEach((result, i) => {
      if (resultIds.has(result.id)) {
        ctx.addIssue({
          code: 'custom',
          path: ['results', i, 'id'],
          message: '測試結果 id 重複',
        })
      }
      resultIds.add(result.id)
    })

    const nos = new Set<number>()
    body.issues.forEach((issue, i) => {
      if (nos.has(issue.no)) {
        ctx.addIssue({
          code: 'custom',
          path: ['issues', i, 'no'],
          message: `${issueLabel(issue.no)} 重複`,
        })
      }
      nos.add(issue.no)
    })

    body.results.forEach((result, i) => {
      if (result.result !== 'fail' && result.issue_nos.length > 0) {
        ctx.addIssue({
          code: 'custom',
          path: ['results', i, 'issue_nos'],
          message: '只有不通過的測試結果可以填相關 bug',
        })
        return
      }
      result.issue_nos.forEach((no, j) => {
        if (!nos.has(no)) {
          ctx.addIssue({
            code: 'custom',
            path: ['results', i, 'issue_nos', j],
            message: `找不到 ${issueLabel(no)}`,
          })
        } else if (result.issue_nos.indexOf(no) !== j) {
          ctx.addIssue({
            code: 'custom',
            path: ['results', i, 'issue_nos', j],
            message: `相關 bug 的 ${issueLabel(no)} 重複`,
          })
        }
      })
    })

    const attachmentIds = new Set<string>()
    body.issues.forEach((issue, i) =>
      issue.attachment_ids.forEach((attachmentId, j) => {
        if (attachmentIds.has(attachmentId)) {
          ctx.addIssue({
            code: 'custom',
            path: ['issues', i, 'attachment_ids', j],
            message: '同一個附件只能放在一個 bug',
          })
        }
        attachmentIds.add(attachmentId)
      })
    )
  })

export const saveReportRoute = createRoute({
  method: 'put',
  path: '/engagements/{id}/report',
  middleware: [requireAuth, requireRole('tester')] as const,
  request: {
    params: z.object({ id: z.uuid({ error: '合作 id 格式錯誤' }) }),
    body: {
      content: { 'application/json': { schema: saveReportBody } },
      required: true,
    },
  },
  responses: {
    200: {
      description:
        '覆蓋整份草稿；沒有帶到的測試結果與 bug 刪除，附件只拿掉連結、不刪檔案',
      content: {
        'application/json': {
          schema: z.object({ data: testReportSchema, error: z.null() }),
        },
      },
    },
    400: {
      description:
        'VALIDATION_FAILED（欄位驗證失敗、相關 bug 對不到、bug 編號重複或用過、附件不屬於這筆合作）',
    },
    401: { description: 'UNAUTHENTICATED（未登入或 session 過期）' },
    403: {
      description:
        'FORBIDDEN（不是測試人員、不是這筆合作的測試人員，或 Origin 不是本站）',
    },
    404: { description: 'NOT_FOUND（合作不存在）' },
    409: {
      description:
        'INVALID_STATE（狀態不是 TESTING，或報告剛在別的地方儲存過）',
    },
  },
})

export const saveReport: RouteHandler<typeof saveReportRoute, AuthEnv> = async (
  c
) => {
  const { id } = c.req.valid('param')
  const body = c.req.valid('json')
  const db = createDb(c.env)
  const now = new Date()

  const parties = await findParties(db, id)
  if (!parties) {
    return fail(c, 404, 'NOT_FOUND', '找不到這筆合作')
  }
  if (sideOf(parties, c.get('user').id) !== 'tester') {
    return fail(c, 403, 'FORBIDDEN', '沒有權限')
  }
  if (parties.engagement.status !== 'TESTING') {
    return fail(c, 409, 'INVALID_STATE', '這筆合作目前不能修改報告')
  }

  const [report] = await db
    .select({
      id: testReports.id,
      status: testReports.status,
      lastIssueNo: testReports.lastIssueNo,
      savedAt: testReports.savedAt,
    })
    .from(testReports)
    .where(eq(testReports.engagementId, id))
  if (report?.status === 'submitted') {
    return fail(c, 409, 'INVALID_STATE', '這筆合作目前不能修改報告')
  }

  const existingIssues = report
    ? await db
        .select({
          id: reportIssues.id,
          no: reportIssues.no,
          createdAt: reportIssues.createdAt,
        })
        .from(reportIssues)
        .where(eq(reportIssues.reportId, report.id))
    : []
  const lastIssueNo = report?.lastIssueNo ?? 0

  // Ids sent for results that are another report's
  const takenResultIds =
    body.results.length > 0
      ? await db
          .select({ id: reportResults.id, reportId: reportResults.reportId })
          .from(reportResults)
          .where(
            inArray(
              reportResults.id,
              body.results.map((result) => result.id)
            )
          )
      : []

  // Every file of the engagement, at most 100 (API.md 27), so the ids are
  // never more than D1's 100 parameters
  const ownAttachments = await db
    .select({ id: attachments.id })
    .from(attachments)
    .where(eq(attachments.engagementId, id))

  const details = [
    ...body.issues.flatMap((issue, i) =>
      issue.no <= lastIssueNo &&
      !existingIssues.some((existing) => existing.no === issue.no)
        ? [
            {
              field: `issues[${i}].no`,
              message: `${issueLabel(issue.no)} 的編號用過了`,
            },
          ]
        : []
    ),
    ...body.results.flatMap((result, i) =>
      takenResultIds.some(
        (taken) => taken.id === result.id && taken.reportId !== report?.id
      )
        ? [{ field: `results[${i}].id`, message: '測試結果 id 重複' }]
        : []
    ),
    ...body.issues.flatMap((issue, i) =>
      issue.attachment_ids.flatMap((attachmentId, j) =>
        ownAttachments.some((own) => own.id === attachmentId)
          ? []
          : [
              {
                field: `issues[${i}].attachment_ids[${j}]`,
                message: '附件不屬於這筆合作',
              },
            ]
      )
    ),
  ]
  if (details.length > 0) {
    return fail(c, 400, 'VALIDATION_FAILED', details[0].message, details)
  }

  const reportId = report?.id ?? crypto.randomUUID()

  // An issue keeps its id and created_at for as long as its number stays
  const issueRows = body.issues.map((issue) => {
    const existing = existingIssues.find((other) => other.no === issue.no)
    const localization = issue.type === 'localization'
    return {
      id: existing?.id ?? crypto.randomUUID(),
      reportId,
      no: issue.no,
      type: issue.type,
      severity: issue.severity,
      frequency: issue.frequency,
      title: issue.title,
      environment: issue.environment,
      // A field the type does not use is null, as API.md TestReport says
      steps: localization ? null : issue.steps,
      screenLocation: localization ? issue.screen_location : null,
      originalText: localization ? issue.original_text : null,
      languageIssueType: localization ? issue.language_issue_type : null,
      suggestedText: localization ? issue.suggested_text : null,
      createdAt: existing?.createdAt ?? now,
    }
  })
  try {
    await saveTogether(db, [
      ...(report
        ? []
        : [
            insertWhere(
              db,
              testReports,
              {
                id: reportId,
                engagementId: id,
                createdAt: now,
                updatedAt: now,
              },
              exists(
                db
                  .select({ id: engagements.id })
                  .from(engagements)
                  .where(
                    and(
                      eq(engagements.id, id),
                      eq(engagements.status, 'TESTING')
                    )
                  )
              )
            ),
          ]),
      // Another tab saving, the report sent, or the engagement no longer
      // TESTING after the checks above
      stopUnless(
        db,
        exists(
          db
            .select({ id: testReports.id })
            .from(testReports)
            .innerJoin(
              engagements,
              eq(engagements.id, testReports.engagementId)
            )
            .where(
              and(
                eq(testReports.id, reportId),
                eq(testReports.status, 'draft'),
                report?.savedAt
                  ? eq(testReports.savedAt, report.savedAt)
                  : isNull(testReports.savedAt),
                eq(engagements.status, 'TESTING')
              )
            )
        )
      ),
      db
        .update(testReports)
        .set({
          environment: body.environment,
          lastIssueNo: Math.max(
            lastIssueNo,
            ...body.issues.map((issue) => issue.no)
          ),
          savedAt: now,
          updatedAt: now,
        })
        .where(eq(testReports.id, reportId)),
      // Their links to issues and files go with them; the files stay
      db.delete(reportResults).where(eq(reportResults.reportId, reportId)),
      db.delete(reportIssues).where(eq(reportIssues.reportId, reportId)),
      ...insertRows(
        db,
        reportResults,
        body.results.map((result, i) => ({
          id: result.id,
          reportId,
          sortOrder: i,
          title: result.title,
          steps: result.steps,
          actualResult: result.actual_result,
          result: result.result,
        }))
      ),
      ...insertRows(db, reportIssues, issueRows),
      ...insertRows(
        db,
        reportResultIssues,
        body.results.flatMap((result) =>
          issueRows
            .filter((issue) => result.issue_nos.includes(issue.no))
            .map((issue) => ({ resultId: result.id, issueId: issue.id }))
        )
      ),
      ...insertRows(
        db,
        reportIssueAttachments,
        body.issues.flatMap((issue, i) =>
          issue.attachment_ids.map((attachmentId, j) => ({
            issueId: issueRows[i].id,
            attachmentId,
            sortOrder: j,
          }))
        )
      ),
    ])
  } catch (err) {
    // Stopped by stopUnless, or a first save racing another first save
    if (
      isNotNullViolation(err, testReports.engagementId) ||
      isUniqueViolation(err, testReports.engagementId)
    ) {
      const latest = await findParties(db, id)
      return latest?.engagement.status === 'TESTING'
        ? fail(
            c,
            409,
            'INVALID_STATE',
            '報告剛在別的地方儲存過，請重新整理後再試'
          )
        : fail(c, 409, 'INVALID_STATE', '這筆合作目前不能修改報告')
    }
    throw err
  }

  return ok(c, await findDraft(db, id))
}
