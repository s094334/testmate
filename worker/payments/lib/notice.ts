import { z } from '@hono/zod-openapi'
import type { HonoRequest } from 'hono'
import { openTradeInfo } from './newebpay'

// The plaintext of TradeInfo, as RespondType=JSON gives it (manual 4.2.2).
// Only what is checked is read
const noticeSchema = z.object({
  Status: z.string(),
  Result: z.object({
    MerchantID: z.string(),
    MerchantOrderNo: z.string(),
    // Int(10) in the manual; a string of digits is taken too
    Amt: z.union([z.int(), z.string().regex(/^\d+$/).transform(Number)]),
    TradeNo: z.string().optional(),
  }),
})

// The notice inside a form NewebPay signed, or null when it is not one. The
// form's own Status and MerchantID are not covered by TradeSha, so only what
// is inside TradeInfo counts. NotifyURL and ReturnURL get the same form
export function readNotice(
  form: Record<string, unknown>,
  keys: { merchantId: string; hashKey: string; hashIv: string }
) {
  const { TradeInfo, TradeSha } = form
  if (typeof TradeInfo !== 'string' || typeof TradeSha !== 'string') {
    return null
  }

  const plaintext = openTradeInfo(
    TradeInfo,
    TradeSha,
    keys.hashKey,
    keys.hashIv
  )
  if (plaintext === null) return null

  // Our own payment form opens with the same keys too, to a query string:
  // only JSON is a notice, so the form cannot be sent back as one
  const parsed = noticeSchema.safeParse(jsonOf(plaintext))
  if (!parsed.success) return null

  const { Status, Result } = parsed.data
  if (Result.MerchantID !== keys.merchantId) return null

  const order = { merchantOrderNo: Result.MerchantOrderNo, amount: Result.Amt }
  if (Status !== 'SUCCESS') return { ...order, paid: false as const }
  if (!Result.TradeNo) return null
  return { ...order, paid: true as const, tradeNo: Result.TradeNo }
}

function jsonOf(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return undefined
  }
}

// The manual does not say which kind of form NewebPay posts, so both are
// read; anything but multipart, no Content-Type included, as urlencoded
export async function formOf(
  req: HonoRequest
): Promise<Record<string, unknown>> {
  if (req.header('Content-Type')?.startsWith('multipart/form-data')) {
    return req.parseBody().catch(() => ({}))
  }
  return Object.fromEntries(new URLSearchParams(await req.text()))
}
