import { eq } from 'drizzle-orm'
import type { Db } from '../../db'
import { engagements, projects } from '../../db/schema'
import { escrowBalance } from './settlement'

export type Side = 'owner' | 'tester'

// The engagement with its project's owner: enough to tell who is asking.
// report_days is here for 開始測試, which works out report_due_at from it,
// end_date for 送出報告, which works out review_due_at, reward for 付款,
// the payment order's amount, and the escrow balance for 驗收通過 and 退款,
// which settle it
export async function findParties(db: Db, id: string) {
  const [row] = await db
    .select({
      ownerId: projects.ownerId,
      reportDays: projects.reportDays,
      endDate: projects.endDate,
      reward: projects.reward,
      escrowBalance: escrowBalance(),
      engagement: engagements,
    })
    .from(engagements)
    .innerJoin(projects, eq(projects.id, engagements.projectId))
    .where(eq(engagements.id, id))
  return row
}

export function sideOf(
  parties: NonNullable<Awaited<ReturnType<typeof findParties>>>,
  userId: string
): Side | null {
  if (userId === parties.ownerId) return 'owner'
  if (userId === parties.engagement.testerId) return 'tester'
  return null
}
