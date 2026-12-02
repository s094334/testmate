import { createRoute, z, type RouteHandler } from '@hono/zod-openapi'
import { and, eq, exists, gt, notExists } from 'drizzle-orm'
import { createDb, insertWhere, isUniqueViolation, type Db } from '../db'
import { engagements, paymentOrders } from '../db/schema'
import { requireAuth, requireRole, type AuthEnv } from '../http/auth'
import { fail, ok } from '../http/response'
import { mpgFieldsOf, mpgGatewayUrl } from '../payments/lib/newebpay'
import { conflictOf, transitions } from './lib/machine'
import { findParties, sideOf } from './lib/parties'

const paymentSchema = z.object({
  payment_order_id: z.uuid(),
  merchant_order_no: z.string(),
  amount: z.int(),
  action_url: z.url(),
  fields: z.object({
    MerchantID: z.string(),
    TradeInfo: z.string(),
    TradeSha: z.string(),
    Version: z.string(),
  }),
})

export const createPaymentRoute = createRoute({
  method: 'post',
  path: '/engagements/{id}/payments',
  middleware: [requireAuth, requireRole('owner')] as const,
  request: {
    params: z.object({ id: z.uuid({ error: '合作 id 格式錯誤' }) }),
  },
  responses: {
    201: {
      description:
        '建立新的付款單，金額為專案的 reward；回傳前端要以 POST 表單送往藍新的網址與欄位',
      content: {
        'application/json': {
          schema: z.object({ data: paymentSchema, error: z.null() }),
        },
      },
    },
    200: {
      description:
        '已有 pending 的付款單，回傳同一張；TradeInfo 每次重新產生（TimeStamp 為現在）',
      content: {
        'application/json': {
          schema: z.object({ data: paymentSchema, error: z.null() }),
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

export const createPayment: RouteHandler<
  typeof createPaymentRoute,
  AuthEnv
> = async (c) => {
  const { id } = c.req.valid('param')
  const db = createDb(c.env)
  const now = new Date()

  const parties = await findParties(db, id)
  if (!parties) {
    return fail(c, 404, 'NOT_FOUND', '找不到這筆合作')
  }
  if (sideOf(parties, c.get('user').id) !== 'owner') {
    return fail(c, 403, 'FORBIDDEN', '沒有權限')
  }

  // Checked as the payment notice's fund checks it, past payment_due_at too:
  // fund refuses then, so a payment made after it could only be refunded
  const conflict = conflictOf(transitions.fund, parties.engagement, now)
  if (conflict) {
    return fail(c, 409, conflict.code, conflict.message)
  }

  const { NEWEBPAY_MERCHANT_ID, NEWEBPAY_HASH_KEY, NEWEBPAY_HASH_IV } = c.env
  if (!NEWEBPAY_MERCHANT_ID || !NEWEBPAY_HASH_KEY || !NEWEBPAY_HASH_IV) {
    throw new Error('NewebPay secrets are not set')
  }

  // Written only if there is no pending order yet and the engagement can
  // still be paid, so two presses at once make one order between them. The
  // partial unique index stops the second where the check alone would not
  // (PostgreSQL), which ends the same way: the order read back is the first's
  const newId = crypto.randomUUID()
  await insertWhere(
    db,
    paymentOrders,
    {
      id: newId,
      engagementId: id,
      // At most 30 letters, digits and underscores, unique in the shop
      // (manual p.31); dev and the live site may share one test shop
      merchantOrderNo: crypto.randomUUID().replaceAll('-', '').slice(0, 30),
      amount: parties.reward,
      status: 'pending',
      createdAt: now,
    },
    exists(
      db
        .select({ id: engagements.id })
        .from(engagements)
        .where(
          and(
            eq(engagements.id, id),
            eq(engagements.status, 'PENDING_PAYMENT'),
            gt(engagements.paymentDueAt, now),
            notExists(pendingOrders(db, id))
          )
        )
    )
  ).catch((err) => {
    if (!isUniqueViolation(err, paymentOrders.engagementId)) throw err
  })

  const [order] = await pendingOrders(db, id)
  if (!order) {
    return fail(c, 409, 'INVALID_STATE', transitions.fund.notAllowed)
  }

  const origin = new URL(c.req.url).origin
  return ok(
    c,
    {
      payment_order_id: order.id,
      merchant_order_no: order.merchantOrderNo,
      amount: order.amount,
      action_url: mpgGatewayUrl,
      fields: mpgFieldsOf(
        {
          merchantId: NEWEBPAY_MERCHANT_ID,
          hashKey: NEWEBPAY_HASH_KEY,
          hashIv: NEWEBPAY_HASH_IV,
        },
        {
          merchantOrderNo: order.merchantOrderNo,
          amount: order.amount,
          notifyUrl: `${origin}/api/payments/notify`,
          returnUrl: `${origin}/api/payments/return`,
          clientBackUrl: `${origin}/owner/projects/${parties.engagement.projectId}`,
          now,
        }
      ),
    },
    order.id === newId ? 201 : 200
  )
}

function pendingOrders(db: Db, engagementId: string) {
  return db
    .select()
    .from(paymentOrders)
    .where(
      and(
        eq(paymentOrders.engagementId, engagementId),
        eq(paymentOrders.status, 'pending')
      )
    )
}
