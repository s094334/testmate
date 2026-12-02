import { createMiddleware } from 'hono/factory'
import { fail } from './response'

export const checkOrigin = createMiddleware(async (c, next) => {
  if (
    (c.req.method === 'POST' || c.req.method === 'PUT') &&
    // 藍新's server posts the payment notice, with no Origin of ours; it is
    // checked by its TradeSha instead (worker/payments/notify.ts)
    !(c.req.method === 'POST' && c.req.path === '/api/payments/notify') &&
    // The owner's browser comes back from 藍新's payment page with a form
    // posted from 藍新's site; it changes nothing (worker/payments/return.ts)
    !(c.req.method === 'POST' && c.req.path === '/api/payments/return') &&
    c.req.header('Origin') !== new URL(c.req.url).origin
  ) {
    return fail(c, 403, 'FORBIDDEN', '沒有權限')
  }
  await next()
})
