import { createRoute, z, type RouteHandler } from '@hono/zod-openapi'
import { createDb } from '../db'
import { requireAuth, requireRole, type AuthEnv } from '../http/auth'
import { fail, ok } from '../http/response'
import { engagementSchema } from './lib/engagement'
import { runTransition, transitions } from './lib/machine'
import { findParties, sideOf } from './lib/parties'

const day = 24 * 60 * 60 * 1000

const extendDeadlineBody = z.object({
  new_due_at: z.iso
    .datetime({ error: '請選擇新的報告期限' })
    .refine(
      (value) => new Date(value).getTime() > Date.now(),
      '新的報告期限要晚於現在'
    ),
  message: z
    .string({ error: '給測試人員的說明格式錯誤' })
    .trim()
    .max(2000, '給測試人員的說明最多 2,000 字')
    .optional(),
})

export const extendDeadlineRoute = createRoute({
  method: 'post',
  path: '/engagements/{id}/extend-deadline',
  middleware: [requireAuth, requireRole('owner')] as const,
  request: {
    params: z.object({ id: z.uuid({ error: '合作 id 格式錯誤' }) }),
    body: {
      content: { 'application/json': { schema: extendDeadlineBody } },
      required: true,
    },
  },
  responses: {
    200: {
      description:
        '報告期限改成 new_due_at，清除 report_overdue_at，deadline_extended 變成 true；狀態維持 TESTING',
      content: {
        'application/json': {
          schema: z.object({ data: engagementSchema, error: z.null() }),
        },
      },
    },
    400: {
      description:
        'VALIDATION_FAILED（id 不是 UUID；new_due_at 沒填、不是時間、不晚於現在，或晚於現在 + report_days；message 超過 2,000 字）',
    },
    401: { description: 'UNAUTHENTICATED（未登入或 session 過期）' },
    403: {
      description:
        'FORBIDDEN（不是負責人、不是這筆合作的負責人，或 Origin 不是本站）',
    },
    404: { description: 'NOT_FOUND（合作不存在）' },
    409: {
      description:
        'INVALID_STATE（狀態不是 TESTING、報告還沒逾期、已經延後過，或檢查後狀態又改變）',
    },
  },
})

export const extendDeadline: RouteHandler<
  typeof extendDeadlineRoute,
  AuthEnv
> = async (c) => {
  const { id } = c.req.valid('param')
  const body = c.req.valid('json')
  const db = createDb(c.env)
  const userId = c.get('user').id
  const newDueAt = new Date(body.new_due_at)

  // The latest allowed date depends on the project's report_days, so it is
  // checked once the engagement is found
  const parties = await findParties(db, id)
  if (!parties) {
    return fail(c, 404, 'NOT_FOUND', '找不到這筆合作')
  }
  if (sideOf(parties, userId) !== 'owner') {
    return fail(c, 403, 'FORBIDDEN', '沒有權限')
  }
  if (newDueAt.getTime() > Date.now() + parties.reportDays * day) {
    const message = `新的報告期限最晚是 ${parties.reportDays} 天後`
    return fail(c, 400, 'VALIDATION_FAILED', message, [
      { field: 'new_due_at', message },
    ])
  }

  const transition = transitions.extendDeadline
  const result = await runTransition(
    db,
    {
      ...transition,
      set: () => ({ ...transition.set(), reportDueAt: newDueAt }),
    },
    id,
    userId
  )

  if ('error' in result) {
    const { status, code, message } = result.error
    return fail(c, status, code, message)
  }

  // TODO: email the tester the new deadline and body.message (phase 4
  // notifier); there is no mailer yet

  return ok(c, result.engagement)
}
