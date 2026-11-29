// Temporary: remove after 藍新. Until the payment order (API.md 26) and the
// payment notice (API.md 46) exist, the owner's 付款 makes the engagement
// FUNDED right away, as the notice would, with no money and no ledger.
// Any owner can mark their own engagement paid with it, on every site
import { createRoute, z, type RouteHandler } from '@hono/zod-openapi'
import { createDb } from '../db'
import { requireAuth, requireRole, type AuthEnv } from '../http/auth'
import { fail, ok } from '../http/response'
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
        '暫時的模擬付款，接上藍新後移除。PENDING_PAYMENT → FUNDED；funded_at 為現在，start_due_at 為 7 天後；沒有付款單與帳本',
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
        'INVALID_STATE（狀態不是 PENDING_PAYMENT，或已過 payment_due_at）',
    },
  },
})

export const simulatePayment: RouteHandler<
  typeof simulatePaymentRoute,
  AuthEnv
> = async (c) => {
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

  return ok(c, result.engagement)
}
