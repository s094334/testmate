import { createRoute, z, type RouteHandler } from '@hono/zod-openapi'
import { and, eq, exists, sql } from 'drizzle-orm'
import { createDb, insertWhere, isNotNullViolation } from '../db'
import {
  disputes,
  engagements,
  reportRejections,
  testReports,
} from '../db/schema'
import { requireAuth, requireRole, type AuthEnv } from '../http/auth'
import { fail, ok } from '../http/response'
import { engagementSchema } from './lib/engagement'
import {
  conflictOf,
  notBeforeEndDate,
  runTransition,
  transitions,
} from './lib/machine'
import { findParties, sideOf } from './lib/parties'
import { stopUnless } from './lib/report'
import { notifyRejected } from '../mail/notifier'

const day = 24 * 60 * 60 * 1000

const rejectBody = z.object({
  reason: z
    .string({ error: '請寫下需要修正的地方' })
    .trim()
    .min(1, '請寫下需要修正的地方')
    .max(2000, '需要修正的地方最多 2,000 字'),
})

export const rejectRoute = createRoute({
  method: 'post',
  path: '/engagements/{id}/reject',
  middleware: [requireAuth, requireRole('owner')] as const,
  request: {
    params: z.object({ id: z.uuid({ error: '合作 id 格式錯誤' }) }),
    body: {
      content: { 'application/json': { schema: rejectBody } },
      required: true,
    },
  },
  responses: {
    200: {
      description:
        '第 1、2 次：SUBMITTED → TESTING，rejection_count + 1，報告回到草稿，report_due_at 為現在 + report_days。第 3 次：SUBMITTED → DISPUTED，rejection_count 維持 2，建立爭議',
      content: {
        'application/json': {
          schema: z.object({ data: engagementSchema, error: z.null() }),
        },
      },
    },
    400: {
      description:
        'VALIDATION_FAILED（id 不是 UUID；reason 沒填、去除前後空白後是空的，或超過 2,000 字）',
    },
    401: { description: 'UNAUTHENTICATED（未登入或 session 過期）' },
    403: {
      description:
        'FORBIDDEN（不是負責人、不是這筆合作的負責人，或 Origin 不是本站）',
    },
    404: { description: 'NOT_FOUND（合作不存在）' },
    409: {
      description:
        'INVALID_STATE（狀態不是 SUBMITTED、已過 review_due_at，或檢查後狀態又改變）',
    },
  },
})

export const reject: RouteHandler<typeof rejectRoute, AuthEnv> = async (c) => {
  const { id } = c.req.valid('param')
  const { reason } = c.req.valid('json')
  const db = createDb(c.env)
  const userId = c.get('user').id

  // rejection_count is read here; the batch below stops if it is no longer
  // this one
  const parties = await findParties(db, id)
  if (!parties) {
    return fail(c, 404, 'NOT_FOUND', '找不到這筆合作')
  }
  if (sideOf(parties, userId) !== 'owner') {
    return fail(c, 403, 'FORBIDDEN', '沒有權限')
  }
  const { rejectionCount } = parties.engagement
  const toDispute = rejectionCount >= 2
  const transition = toDispute
    ? transitions.rejectToDispute
    : transitions.reject
  const conflict = conflictOf(transition, parties.engagement, new Date())
  if (conflict) return fail(c, 409, conflict.code, conflict.message)

  const [report] = await db
    .select({ id: testReports.id })
    .from(testReports)
    .where(eq(testReports.engagementId, id))
  if (!report) {
    return fail(c, 409, 'INVALID_STATE', transition.notAllowed)
  }

  try {
    const result = await runTransition(
      db,
      {
        ...transition,
        alsoWrite: ({ db, now, happened }) => [
          stopUnless(
            db,
            sql`not ${happened} or ${exists(
              db
                .select({ id: engagements.id })
                .from(engagements)
                .where(
                  and(
                    eq(engagements.id, id),
                    eq(engagements.rejectionCount, rejectionCount)
                  )
                )
            )}`
          ),
          // Kept for good, the reason too. The tester reads them with the
          // draft (API.md 28)
          insertWhere(
            db,
            reportRejections,
            {
              reportId: report.id,
              no: sql`(select coalesce(max(${reportRejections.no}), 0) + 1 from ${reportRejections} where ${reportRejections.reportId} = ${report.id})`,
              reason,
              createdAt: now,
            },
            happened
          ),
          toDispute
            ? insertWhere(
                db,
                disputes,
                {
                  engagementId: id,
                  startedAt: now,
                  disputeDueAt: notBeforeEndDate(
                    now.getTime() + 7 * day,
                    parties.endDate
                  ),
                },
                happened
              )
            : // Back to a draft the tester can change and send again. The
              // owner still reads the last submission until then
              db
                .update(testReports)
                .set({ status: 'draft', updatedAt: now })
                .where(and(eq(testReports.id, report.id), happened)),
        ],
        uniqueColumns: [disputes.engagementId],
      },
      id,
      userId
    )

    if ('error' in result) {
      const { status, code, message } = result.error
      return fail(c, status, code, message)
    }

    // TODO: on the 3rd time, email the tester about the dispute and its
    // deadline instead; the owner gets nothing, they sent it back
    if (!toDispute) notifyRejected(c, id, reason)

    return ok(c, result.engagement)
  } catch (err) {
    if (isNotNullViolation(err, testReports.engagementId)) {
      return fail(c, 409, 'INVALID_STATE', transition.notAllowed)
    }
    throw err
  }
}
