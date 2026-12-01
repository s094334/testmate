import { createRoute, z, type RouteHandler } from '@hono/zod-openapi'
import { eq } from 'drizzle-orm'
import { createDb } from '../db'
import { engagements, ratings } from '../db/schema'
import { requireAuth, type AuthEnv } from '../http/auth'
import { fail, ok } from '../http/response'
import { ratingBody, ratingOf, ratingSchema } from './lib/rating'

export const updateRatingRoute = createRoute({
  method: 'put',
  path: '/ratings/{id}',
  middleware: [requireAuth] as const,
  request: {
    params: z.object({ id: z.uuid({ error: '評價 id 格式錯誤' }) }),
    body: {
      required: true,
      content: { 'application/json': { schema: ratingBody } },
    },
  },
  responses: {
    200: {
      description: '修改成功；沒有帶 comment 時評論清空',
      content: {
        'application/json': {
          schema: z.object({ data: ratingSchema, error: z.null() }),
        },
      },
    },
    400: {
      description:
        'VALIDATION_FAILED（id 不是 UUID；score 不是 1～5 的整數；comment 超過 500 字）',
    },
    401: { description: 'UNAUTHENTICATED（未登入或 session 過期）' },
    403: { description: 'FORBIDDEN（不是評價者本人，或 Origin 不是本站）' },
    404: { description: 'NOT_FOUND（評價不存在）' },
    409: { description: 'INVALID_STATE（已過 rating_due_at，評價已公開）' },
  },
})

export const updateRating: RouteHandler<
  typeof updateRatingRoute,
  AuthEnv
> = async (c) => {
  const { id } = c.req.valid('param')
  const body = c.req.valid('json')
  const db = createDb(c.env)

  const [found] = await db
    .select({ raterId: ratings.raterId, ratingDueAt: engagements.ratingDueAt })
    .from(ratings)
    .innerJoin(engagements, eq(engagements.id, ratings.engagementId))
    .where(eq(ratings.id, id))

  if (!found) {
    return fail(c, 404, 'NOT_FOUND', '找不到這則評價')
  }
  if (found.raterId !== c.get('user').id) {
    return fail(c, 403, 'FORBIDDEN', '沒有權限')
  }

  // rating_due_at never moves once an engagement is COMPLETED, so there is
  // nothing to race against but the clock
  const now = new Date()
  if (!found.ratingDueAt || found.ratingDueAt <= now) {
    return fail(c, 409, 'INVALID_STATE', '評價已經公開，不能再修改')
  }

  const [rating] = await db
    .update(ratings)
    .set({ score: body.score, comment: body.comment ?? '', updatedAt: now })
    .where(eq(ratings.id, id))
    .returning()

  return ok(c, ratingOf(rating, found.ratingDueAt, now))
}
