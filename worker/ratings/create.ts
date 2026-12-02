import { createRoute, z, type RouteHandler } from '@hono/zod-openapi'
import { createDb, isUniqueViolation } from '../db'
import { ratings } from '../db/schema'
import { findParties, sideOf } from '../engagements/lib/parties'
import { requireAuth, type AuthEnv } from '../http/auth'
import { fail, ok } from '../http/response'
import { ratingBody, ratingOf, ratingSchema } from './lib/rating'
import { notifyRated } from '../mail/notifier'

export const createRatingRoute = createRoute({
  method: 'post',
  path: '/ratings',
  middleware: [requireAuth] as const,
  request: {
    body: {
      required: true,
      content: {
        'application/json': {
          schema: ratingBody.extend({
            engagement_id: z.uuid({ error: '合作 id 格式錯誤' }),
          }),
        },
      },
    },
  },
  responses: {
    201: {
      description: '送出成功；評價期限到了才公開，published_at 在那之前是 null',
      content: {
        'application/json': {
          schema: z.object({ data: ratingSchema, error: z.null() }),
        },
      },
    },
    400: {
      description:
        'VALIDATION_FAILED（engagement_id 不是 UUID；score 不是 1～5 的整數；comment 超過 500 字）',
    },
    401: { description: 'UNAUTHENTICATED（未登入或 session 過期）' },
    403: {
      description: 'FORBIDDEN（不是這筆合作的雙方，或 Origin 不是本站）',
    },
    404: { description: 'NOT_FOUND（合作不存在）' },
    409: {
      description:
        'INVALID_STATE（合作不是 COMPLETED，或已過 rating_due_at）、ALREADY_RATED（已經評價過）',
    },
  },
})

export const createRating: RouteHandler<
  typeof createRatingRoute,
  AuthEnv
> = async (c) => {
  const body = c.req.valid('json')
  const userId = c.get('user').id
  const db = createDb(c.env)

  const parties = await findParties(db, body.engagement_id)
  if (!parties) {
    return fail(c, 404, 'NOT_FOUND', '找不到這筆合作')
  }

  const side = sideOf(parties, userId)
  if (!side) {
    return fail(c, 403, 'FORBIDDEN', '沒有權限')
  }

  const { engagement } = parties
  const now = new Date()
  if (engagement.status !== 'COMPLETED' || !engagement.ratingDueAt) {
    return fail(c, 409, 'INVALID_STATE', '這筆合作還沒完成，不能評價')
  }
  if (engagement.ratingDueAt <= now) {
    return fail(c, 409, 'INVALID_STATE', '已經過了評價期限')
  }

  const [rating] = await db
    .insert(ratings)
    .values({
      engagementId: engagement.id,
      raterId: userId,
      rateeId: side === 'owner' ? engagement.testerId : parties.ownerId,
      score: body.score,
      comment: body.comment ?? '',
      submittedAt: now,
      updatedAt: now,
    })
    .returning()
    // The unique (engagement_id, rater_id) index stops a second rating, even
    // from two presses at once
    .catch((err) => {
      if (isUniqueViolation(err, ratings.engagementId)) return []
      throw err
    })

  if (!rating) {
    return fail(c, 409, 'ALREADY_RATED', '這筆合作已經評價過')
  }

  notifyRated(c, engagement.id, side === 'owner' ? 'tester' : 'owner')

  return ok(c, ratingOf(rating, engagement.ratingDueAt, now), 201)
}
