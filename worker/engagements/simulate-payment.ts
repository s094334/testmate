// For development only: makes the engagement FUNDED right away, as 藍新's
// payment notice would, with no payment order and no ledger. 藍新 cannot
// reach a local machine with its notice, so this is how an engagement gets
// past 付款 there. Only where .dev.vars turns SIMULATED_PAYMENT on; dev and
// the live site answer as if it were not there
import { createRoute, z, type RouteHandler } from '@hono/zod-openapi'
import { createDb } from '../db'
import { requireAuth, requireRole, type AuthEnv } from '../http/auth'
import { fail, ok } from '../http/response'
import { notifyFunded } from '../mail/notifier'
import { engagementSchema } from './lib/engagement'
import { runTransition, transitions } from './lib/machine'
import { findParties, sideOf } from './lib/parties'

export const simulatePaymentRoute = createRoute({
  method: 'post',
  path: '/engagements/{id}/simulate-payment',
  middleware: [requireAuth, requireRole('owner')] as const,
  request: {
    params: z.object({ id: z.uuid({ error: '合作 id 格式錯誤' }) }),
  },
  responses: {
    200: {
      description:
        '開發用的模擬付款，只在 SIMULATED_PAYMENT 為 on 的環境（本機）可用。PENDING_PAYMENT → FUNDED；funded_at 為現在，start_due_at 為 7 天後；沒有付款單與帳本',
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
    404: {
      description: 'NOT_FOUND（合作不存在，或這個環境沒有開啟模擬付款）',
    },
    409: {
      description:
        'INVALID_STATE（狀態不是 PENDING_PAYMENT，或已過 payment_due_at）',
    },
  },
})

export const simulatePayment: RouteHandler<
  typeof simulatePaymentRoute,
  AuthEnv
> = async (c) => {
  if (c.env.SIMULATED_PAYMENT !== 'on') {
    return fail(c, 404, 'NOT_FOUND', '找不到這個 API')
  }

  const { id } = c.req.valid('param')
  const db = createDb(c.env)

  // The transition is the payment notice's, by 'system', so it checks no
  // user: who may press 付款 is checked here
  const parties = await findParties(db, id)

  if (!parties) {
    return fail(c, 404, 'NOT_FOUND', '找不到這筆合作')
  }

  if (sideOf(parties, c.get('user').id) !== 'owner') {
    return fail(c, 403, 'FORBIDDEN', '沒有權限')
  }

  const result = await runTransition(db, transitions.fund, id)

  if ('error' in result) {
    const { status, code, message } = result.error
    return fail(c, status, code, message)
  }

  notifyFunded(c, id)

  return ok(c, result.engagement)
}
