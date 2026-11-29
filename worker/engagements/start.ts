import { createRoute, z, type RouteHandler } from '@hono/zod-openapi'
import { createDb } from '../db'
import { requireAuth, requireRole, type AuthEnv } from '../http/auth'
import { fail, ok } from '../http/response'
import { engagementSchema } from './lib/engagement'
import { runTransition, transitions } from './lib/machine'

export const startRoute = createRoute({
  method: 'post',
  path: '/engagements/{id}/start',
  middleware: [requireAuth, requireRole('tester')] as const,
  request: {
    params: z.object({ id: z.uuid({ error: '合作 id 格式錯誤' }) }),
  },
  responses: {
    200: {
      description:
        'FUNDED → TESTING；report_due_at 為現在 + 專案的 report_days',
      content: {
        'application/json': {
          schema: z.object({ data: engagementSchema, error: z.null() }),
        },
      },
    },
    400: { description: 'VALIDATION_FAILED（id 不是 UUID）' },
    401: { description: 'UNAUTHENTICATED（未登入或 session 過期）' },
    403: {
      description:
        'FORBIDDEN（不是測試人員、不是這筆合作的測試人員，或 Origin 不是本站）',
    },
    404: { description: 'NOT_FOUND（合作不存在）' },
    409: {
      description:
        'INVALID_STATE（狀態不是 FUNDED，或已過 start_due_at）；ENVIRONMENT_NOT_PROVIDED（負責人還沒按已提供環境）',
    },
  },
})

export const start: RouteHandler<typeof startRoute, AuthEnv> = async (c) => {
  const { id } = c.req.valid('param')
  const result = await runTransition(
    createDb(c.env),
    transitions.start,
    id,
    c.get('user').id
  )

  if ('error' in result) {
    const { status, code, message } = result.error
    return fail(c, status, code, message)
  }

  // TODO: email the owner that testing has started (phase 4 notifier); there is no mailer yet

  return ok(c, result.engagement)
}
