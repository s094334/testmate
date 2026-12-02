import { createRoute, z, type RouteHandler } from '@hono/zod-openapi'
import { createDb } from '../db'
import { requireAuth, requireRole, type AuthEnv } from '../http/auth'
import { fail, ok } from '../http/response'
import { engagementSchema } from './lib/engagement'
import { runTransition, transitions } from './lib/machine'

export const provideEnvironmentRoute = createRoute({
  method: 'post',
  path: '/engagements/{id}/provide-environment',
  middleware: [requireAuth, requireRole('owner')] as const,
  request: {
    params: z.object({ id: z.uuid({ error: '合作 id 格式錯誤' }) }),
  },
  responses: {
    200: {
      description: '維持 FUNDED，記錄 environment_provided_at',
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
        'FORBIDDEN（不是負責人、不是這筆合作的負責人，或 Origin 不是本站）',
    },
    404: { description: 'NOT_FOUND（合作不存在）' },
    409: {
      description:
        'INVALID_STATE（狀態不是 FUNDED、已經按過，或已過 start_due_at）',
    },
  },
})

export const provideEnvironment: RouteHandler<
  typeof provideEnvironmentRoute,
  AuthEnv
> = async (c) => {
  const { id } = c.req.valid('param')
  const result = await runTransition(
    createDb(c.env),
    transitions.provideEnvironment,
    id,
    c.get('user').id
  )

  if ('error' in result) {
    const { status, code, message } = result.error
    return fail(c, status, code, message)
  }

  // TODO: email the tester that the environment is on its way (phase 4 notifier); there is no mailer yet

  return ok(c, result.engagement)
}
