import { z } from '@hono/zod-openapi'
import { and, count, eq, inArray, lte, sql, type SQLWrapper } from 'drizzle-orm'
import type { Db } from '../../db'
import { engagements, ratings } from '../../db/schema'

// API.md `Rating`
export const ratingSchema = z.object({
  id: z.uuid(),
  engagement_id: z.uuid(),
  score: z.int(),
  comment: z.string(),
  submitted_at: z.iso.datetime(),
  published_at: z.iso.datetime().nullable(),
})

export const ratingBody = z.object(
  {
    score: z
      .int({ error: '請選擇 1 到 5 顆星' })
      .min(1, '請選擇 1 到 5 顆星')
      .max(5, '請選擇 1 到 5 顆星'),
    comment: z
      .string({ error: '評論格式錯誤' })
      .trim()
      .max(500, '評論最多 500 字')
      .optional(),
  },
  { error: '請求格式錯誤' }
)

export function ratingOf(
  rating: typeof ratings.$inferSelect,
  ratingDueAt: Date | null,
  now = new Date()
) {
  return {
    id: rating.id,
    engagement_id: rating.engagementId,
    score: rating.score,
    comment: rating.comment,
    submitted_at: rating.submittedAt,
    published_at: ratingDueAt && ratingDueAt <= now ? ratingDueAt : null,
  }
}

// Holds on a query joined to the rating's engagement
export function isPublished(now = new Date()) {
  return lte(engagements.ratingDueAt, now)
}

// average_score and rating_count of each user, counting public ratings only
export async function findScores(db: Db, userIds: SQLWrapper | string[]) {
  const rows = await db
    .select({
      userId: ratings.rateeId,
      averageScore: sql<number>`round(avg(${ratings.score}), 1)`,
      ratingCount: count(),
    })
    .from(ratings)
    .innerJoin(engagements, eq(engagements.id, ratings.engagementId))
    .where(and(inArray(ratings.rateeId, userIds), isPublished()))
    .groupBy(ratings.rateeId)

  return (userId: string) => {
    const row = rows.find((row) => row.userId === userId)
    return row
      ? { average_score: row.averageScore, rating_count: row.ratingCount }
      : { average_score: null, rating_count: 0 }
  }
}
