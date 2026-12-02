import { createRoute, z, type RouteHandler } from '@hono/zod-openapi'
import { createDb } from '../db'
import { requireAuth, type AuthEnv } from '../http/auth'
import { fail, ok } from '../http/response'
import { disputeOf, disputeSchema, findLatestDispute } from './lib/dispute'
import { findParties, sideOf } from './lib/parties'

export const getDisputeRoute = createRoute({
  method: 'get',
  path: '/engagements/{id}/dispute',
  middleware: [requireAuth] as const,
  request: {
    params: z.object({ id: z.uuid({ error: '合作 id 格式錯誤' }) }),
  },
  responses: {
    200: {
      description: '最新一筆爭議；雙方都送出選擇後才看得到對方選了什麼',
      content: {
        'application/json': {
          schema: z.object({ data: disputeSchema, error: z.null() }),
        },
      },
    },
    400: { description: 'VALIDATION_FAILED（id 不是 UUID）' },
    401: { description: 'UNAUTHENTICATED（未登入或 session 過期）' },
    403: { description: 'FORBIDDEN（不是這筆合作的負責人或測試人員）' },
    404: { description: 'NOT_FOUND（合作不存在，或沒有進入過爭議）' },
  },
})

export const getDispute: RouteHandler<typeof getDisputeRoute, AuthEnv> = async (
  c
) => {
  const { id } = c.req.valid('param')
  const db = createDb(c.env)

  const parties = await findParties(db, id)
  if (!parties) {
    return fail(c, 404, 'NOT_FOUND', '找不到這筆合作')
  }
  const side = sideOf(parties, c.get('user').id)
  if (!side) {
    return fail(c, 403, 'FORBIDDEN', '沒有權限')
  }

  const dispute = await findLatestDispute(db, id)
  if (!dispute) {
    return fail(c, 404, 'NOT_FOUND', '這筆合作沒有爭議')
  }

  return ok(c, disputeOf(dispute, side))
}
