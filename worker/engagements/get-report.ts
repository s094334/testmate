import { createRoute, z, type RouteHandler } from '@hono/zod-openapi'
import { createDb } from '../db'
import { requireAuth, type AuthEnv } from '../http/auth'
import { fail, ok } from '../http/response'
import { findParties, sideOf } from './lib/parties'
import { findDraft, findShownReport, testReportSchema } from './lib/report'

export const getReportRoute = createRoute({
  method: 'get',
  path: '/engagements/{id}/report',
  middleware: [requireAuth] as const,
  request: {
    params: z.object({ id: z.uuid({ error: '合作 id 格式錯誤' }) }),
  },
  responses: {
    200: {
      description:
        '測試人員讀到草稿；負責人讀到最近一次送出的內容，從沒送出過時是空報告',
      content: {
        'application/json': {
          schema: z.object({ data: testReportSchema, error: z.null() }),
        },
      },
    },
    400: { description: 'VALIDATION_FAILED（id 不是 UUID）' },
    401: { description: 'UNAUTHENTICATED（未登入或 session 過期）' },
    403: { description: 'FORBIDDEN（不是這筆合作的負責人或測試人員）' },
    404: { description: 'NOT_FOUND（合作不存在）' },
  },
})

export const getReport: RouteHandler<typeof getReportRoute, AuthEnv> = async (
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

  return ok(
    c,
    side === 'tester' ? await findDraft(db, id) : await findShownReport(db, id)
  )
}
