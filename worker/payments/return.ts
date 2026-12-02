import { createRoute, type RouteHandler } from '@hono/zod-openapi'
import { eq } from 'drizzle-orm'
import { createDb } from '../db'
import { engagements, paymentOrders } from '../db/schema'
import { formOf, readNotice } from './lib/notice'

export const paymentReturnRoute = createRoute({
  method: 'post',
  path: '/payments/return',
  responses: {
    303: {
      description:
        '藍新的 ReturnURL，由負責人的瀏覽器 POST 回來。不寫入資料庫、不改變狀態；付款結果只看付款通知。驗證成功且找得到付款單：Location 為 /owner/projects/{專案 id}?payment=return，藍新回傳付款失敗時為 ?payment=failed；TradeSha 錯誤、解密失敗、內容不符、訂單編號不存在、金鑰沒設或任何錯誤：Location 為 /owner，不帶 id',
    },
  },
})

// The owner sees whatever this answers, so every failure goes to the owner's
// home instead of an error. The project id comes from the database, never
// from the request, so this cannot send anyone off the site
export const paymentReturn: RouteHandler<
  typeof paymentReturnRoute,
  { Bindings: Env }
> = async (c) => {
  try {
    const { NEWEBPAY_MERCHANT_ID, NEWEBPAY_HASH_KEY, NEWEBPAY_HASH_IV } = c.env
    if (!NEWEBPAY_MERCHANT_ID || !NEWEBPAY_HASH_KEY || !NEWEBPAY_HASH_IV) {
      throw new Error('NewebPay secrets are not set')
    }

    const notice = readNotice(await formOf(c.req), {
      merchantId: NEWEBPAY_MERCHANT_ID,
      hashKey: NEWEBPAY_HASH_KEY,
      hashIv: NEWEBPAY_HASH_IV,
    })
    if (!notice) return c.redirect('/owner', 303)

    const [order] = await createDb(c.env)
      .select({ projectId: engagements.projectId })
      .from(paymentOrders)
      .innerJoin(engagements, eq(engagements.id, paymentOrders.engagementId))
      .where(eq(paymentOrders.merchantOrderNo, notice.merchantOrderNo))
    if (!order) return c.redirect('/owner', 303)

    // A failure is shown at once: 藍新 may send no notice for it (seen while
    // its test site was down for maintenance), and the page would wait for
    // nothing. Whether it was paid is still left to the page, which asks the
    // API: only the payment notice decides that
    return c.redirect(
      `/owner/projects/${order.projectId}?payment=${notice.paid ? 'return' : 'failed'}`,
      303
    )
  } catch (err) {
    console.error(err)
    return c.redirect('/owner', 303)
  }
}
