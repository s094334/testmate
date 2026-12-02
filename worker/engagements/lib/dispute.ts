import { z } from '@hono/zod-openapi'
import { desc, eq } from 'drizzle-orm'
import type { Db } from '../../db'
import { disputeChoices, disputeResults, disputes } from '../../db/schema'
import type { Side } from './parties'

// API.md `Dispute`
export const disputeSchema = z.object({
  status: z.enum(['open', 'resolved']),
  started_at: z.iso.datetime(),
  dispute_due_at: z.iso.datetime(),
  my_choice: z.enum(disputeChoices).nullable(),
  counterpart_chosen: z.boolean(),
  // Only once both sides have chosen
  counterpart_choice: z.enum(disputeChoices).nullable(),
  result: z.enum(disputeResults).nullable(),
})

// The latest one: after a continue the engagement can come back to a dispute
export async function findLatestDispute(db: Db, engagementId: string) {
  const [dispute] = await db
    .select()
    .from(disputes)
    .where(eq(disputes.engagementId, engagementId))
    .orderBy(desc(disputes.startedAt))
    .limit(1)
  return dispute ?? null
}

export function disputeOf(dispute: typeof disputes.$inferSelect, side: Side) {
  const mine = side === 'owner' ? dispute.ownerChoice : dispute.testerChoice
  const theirs = side === 'owner' ? dispute.testerChoice : dispute.ownerChoice
  return {
    status: dispute.resolvedAt ? ('resolved' as const) : ('open' as const),
    started_at: dispute.startedAt,
    dispute_due_at: dispute.disputeDueAt,
    my_choice: mine,
    counterpart_chosen: theirs !== null,
    counterpart_choice: mine && theirs,
    result: dispute.result,
  }
}
