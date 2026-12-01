import { createRoute, z, type RouteHandler } from '@hono/zod-openapi'
import { and, desc, eq, sql } from 'drizzle-orm'
import { avatarShapes } from '../../shared/avatar-shapes'
import { createDb } from '../db'
import {
  companies,
  engagements,
  projects,
  ratings,
  testerProfiles,
  users,
} from '../db/schema'
import { fail, ok } from '../http/response'
import { findScores, isPublished } from './lib/rating'

export const listRatingsRoute = createRoute({
  method: 'get',
  path: '/ratings',
  request: {
    query: z.object({
      user_id: z.uuid({ error: '請指定使用者' }),
    }),
  },
  responses: {
    200: {
      description:
        '這位使用者收到的已公開評價，依公開時間新到舊，每則附評價者的大頭貼形狀與角色；平均星等與評價數也只算已公開的',
      content: {
        'application/json': {
          schema: z.object({
            data: z.object({
              average_score: z.number().nullable(),
              rating_count: z.int(),
              items: z.array(
                z.object({
                  id: z.uuid(),
                  score: z.int(),
                  comment: z.string(),
                  // The company name, or a tester's nickname: never a real
                  // name. null for a tester with no nickname
                  rater_name: z.string().nullable(),
                  rater_avatar_shape: z.enum(avatarShapes),
                  rater_role: z.enum(['owner', 'tester']),
                  project_name: z.string(),
                  published_at: z.iso.datetime(),
                })
              ),
            }),
            error: z.null(),
          }),
        },
      },
    },
    400: { description: 'VALIDATION_FAILED（沒有帶 user_id，或不是 UUID）' },
    404: { description: 'NOT_FOUND（使用者不存在）' },
  },
})

export const listRatings: RouteHandler<
  typeof listRatingsRoute,
  { Bindings: Env }
> = async (c) => {
  const { user_id: userId } = c.req.valid('query')
  const db = createDb(c.env)

  const [user] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.id, userId))
  if (!user) {
    return fail(c, 404, 'NOT_FOUND', '找不到這位使用者')
  }

  const items = await db
    .select({
      id: ratings.id,
      score: ratings.score,
      comment: ratings.comment,
      rater_name: sql<
        string | null
      >`coalesce(${companies.name}, nullif(${testerProfiles.nickname}, ''))`,
      rater_avatar_shape: users.avatarShape,
      rater_role: users.role,
      project_name: projects.name,
      published_at: sql<Date>`${engagements.ratingDueAt}`.mapWith(
        engagements.ratingDueAt
      ),
    })
    .from(ratings)
    .innerJoin(engagements, eq(engagements.id, ratings.engagementId))
    .innerJoin(projects, eq(projects.id, engagements.projectId))
    .innerJoin(users, eq(users.id, ratings.raterId))
    .leftJoin(companies, eq(companies.userId, ratings.raterId))
    .leftJoin(testerProfiles, eq(testerProfiles.userId, ratings.raterId))
    .where(and(eq(ratings.rateeId, userId), isPublished()))
    .orderBy(desc(engagements.ratingDueAt), desc(ratings.submittedAt))

  const scoreOf = await findScores(db, [userId])

  return ok(c, { ...scoreOf(userId), items })
}
