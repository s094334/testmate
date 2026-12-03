import { createRoute, z, type RouteHandler } from '@hono/zod-openapi'
import { and, eq, exists, ne } from 'drizzle-orm'
import { createDb, insertWhere, saveTogether, type Db } from '../db'
import { ledgerEntries, paymentOrders } from '../db/schema'
import { runTransition, transitions } from '../engagements/lib/machine'
import { fail, ok } from '../http/response'
import { notifyFunded } from '../mail/notifier'
import { formOf, readNotice } from './lib/notice'

export const paymentNoticeRoute = createRoute({
  method: 'post',
  path: '/payments/notify',
  responses: {
    200: {
      description:
        '藍新的 NotifyURL。付款成功：PENDING_PAYMENT → FUNDED，付款單 paid，帳本 escrow_in；遲到的付款（合作不能付款，含已過 payment_due_at）：付款單 paid，帳本 escrow_in 與等額 refund，合作不變；付款失敗：pending 的付款單改為 failed；同一張付款單重複通知不重複入帳',
      content: {
        'application/json': {
          schema: z.object({
            data: z.object({ received: z.literal(true) }),
            error: z.null(),
          }),
        },
      },
    },
    400: {
      description:
        'VALIDATION_FAILED（TradeSha 錯誤、解密失敗、內容不是 JSON 或格式不符、商店代號不符、訂單編號不存在、金額不符）；資料不變',
    },
  },
})

type PaymentOrder = typeof paymentOrders.$inferSelect

// Every notice that is NewebPay's and matches its order answers 200, done
// or not: NewebPay sends anything else again, three times (manual p.96)
export const paymentNotice: RouteHandler<
  typeof paymentNoticeRoute,
  { Bindings: Env }
> = async (c) => {
  const { NEWEBPAY_MERCHANT_ID, NEWEBPAY_HASH_KEY, NEWEBPAY_HASH_IV } = c.env
  if (!NEWEBPAY_MERCHANT_ID || !NEWEBPAY_HASH_KEY || !NEWEBPAY_HASH_IV) {
    throw new Error('NewebPay secrets are not set')
  }

  const notice = readNotice(await formOf(c.req), {
    merchantId: NEWEBPAY_MERCHANT_ID,
    hashKey: NEWEBPAY_HASH_KEY,
    hashIv: NEWEBPAY_HASH_IV,
  })
  if (!notice) {
    return fail(c, 400, 'VALIDATION_FAILED', '付款通知驗證失敗')
  }

  const db = createDb(c.env)
  const [order] = await db
    .select()
    .from(paymentOrders)
    .where(eq(paymentOrders.merchantOrderNo, notice.merchantOrderNo))

  // The amount is always the order's; the notice's only has to agree
  if (!order || order.amount !== notice.amount) {
    return fail(c, 400, 'VALIDATION_FAILED', '付款通知與付款單不符')
  }

  // A paid order is never touched again: the same notice came twice, or a
  // failure came after the success
  if (order.status !== 'paid') {
    if (notice.paid) {
      if (await pay(db, order, notice.tradeNo)) {
        notifyFunded(c, order.engagementId)
      }
    } else if (order.status === 'pending') {
      await markFailed(db, order.id)
    }
  }

  return ok(c, { received: true as const })
}

// fund, with the order paid and its escrow_in in the same batch, written only
// if the transition is. When the engagement cannot be funded, as checked or
// by the time the batch runs, the payment is late instead. Whether it funded
async function pay(db: Db, order: PaymentOrder, tradeNo: string) {
  const result = await runTransition(
    db,
    {
      ...transitions.fund,
      alsoWrite: ({ db, now, happened }) => [
        db
          .update(paymentOrders)
          .set({ status: 'paid', tradeNo, paidAt: now })
          .where(
            and(
              eq(paymentOrders.id, order.id),
              ne(paymentOrders.status, 'paid'),
              happened
            )
          ),
        // A paid order always has its escrow_in. So if this order was paid
        // after it was read (a late payment's batch got there first), this
        // one clashes and the whole batch is undone, the FUNDED too; the
        // clash comes back as a 409, and recordLatePayment finds it paid
        insertWhere(
          db,
          ledgerEntries,
          {
            engagementId: order.engagementId,
            type: 'escrow_in',
            amount: order.amount,
            paymentOrderId: order.id,
            createdAt: now,
          },
          happened
        ),
      ],
      uniqueColumns: [ledgerEntries.paymentOrderId],
    },
    order.engagementId
  )

  if (!('error' in result)) return true
  // The money was taken all the same, so it is kept and refunded rather than
  // answered with an error NewebPay would only send again to the same state
  if (result.error.status !== 409) {
    throw new Error(`Payment order ${order.id}: ${result.error.code}`)
  }
  await recordLatePayment(db, order, tradeNo)
  return false
}

// API.md 46 遲到的付款, which takes in PENDING_PAYMENT past payment_due_at
// too: fund refuses it, with no grace period (DECISIONS 遲到的付款).
// The escrow_in goes first, only if the order is not paid yet; the refund and
// the order hold that it is there, which a fresh id can only be when this
// batch wrote it, as runTransition does with its event
async function recordLatePayment(db: Db, order: PaymentOrder, tradeNo: string) {
  const now = new Date()
  const escrowInId = crypto.randomUUID()
  const escrowInWritten = exists(
    db
      .select({ id: ledgerEntries.id })
      .from(ledgerEntries)
      .where(eq(ledgerEntries.id, escrowInId))
  )

  await saveTogether(db, [
    insertWhere(
      db,
      ledgerEntries,
      {
        id: escrowInId,
        engagementId: order.engagementId,
        type: 'escrow_in',
        amount: order.amount,
        paymentOrderId: order.id,
        createdAt: now,
      },
      exists(
        db
          .select({ id: paymentOrders.id })
          .from(paymentOrders)
          .where(
            and(
              eq(paymentOrders.id, order.id),
              ne(paymentOrders.status, 'paid')
            )
          )
      )
    ),
    insertWhere(
      db,
      ledgerEntries,
      {
        engagementId: order.engagementId,
        type: 'refund',
        amount: order.amount,
        paymentOrderId: order.id,
        createdAt: now,
      },
      escrowInWritten
    ),
    db
      .update(paymentOrders)
      .set({ status: 'paid', tradeNo, paidAt: now })
      .where(and(eq(paymentOrders.id, order.id), escrowInWritten)),
  ])

  // TODO: email the owner that the payment will be refunded (phase 4
  // notifier), only when the escrow_in above was written; there is no
  // mailer yet
}

// The engagement stays PENDING_PAYMENT; the owner can start a new order
function markFailed(db: Db, orderId: string) {
  return db
    .update(paymentOrders)
    .set({ status: 'failed' })
    .where(
      and(eq(paymentOrders.id, orderId), eq(paymentOrders.status, 'pending'))
    )
}
