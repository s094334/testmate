// settlement: what an engagement's escrow becomes when it ends, written to
// the ledger by engagementMachine in the transition's batch and read back
// from it for Engagement's escrow_balance and settlement
import { sql, type SQL } from 'drizzle-orm'
import type { BatchItem } from 'drizzle-orm/batch'
import { payoutOf } from '../../../shared/platform-fee'
import { insertWhere, type Db } from '../../db'
import { engagements, ledgerEntries } from '../../db/schema'

// For a select from engagements. payout, platform_fee and refund all take
// money out of escrow
export function escrowBalance() {
  return sql<number>`(
    select coalesce(sum(
      case when ${ledgerEntries.type} = 'escrow_in'
        then ${ledgerEntries.amount} else -${ledgerEntries.amount} end
    ), 0)
    from ${ledgerEntries}
    where ${ledgerEntries.engagementId} = ${engagements.id}
  )`.mapWith(Number)
}

// For a select from engagements. Only the entries written by settle, which
// have no payment order: a late payment's refund has its order, and it only
// gives back that order's own escrow_in
export function settled(type: 'payout' | 'platform_fee' | 'refund') {
  return sql<number>`(
    select coalesce(sum(${ledgerEntries.amount}), 0)
    from ${ledgerEntries}
    where ${ledgerEntries.engagementId} = ${engagements.id}
      and ${ledgerEntries.type} = ${type}
      and ${ledgerEntries.paymentOrderId} is null
  )`.mapWith(Number)
}

// For a select from engagements: when settle wrote its entries, which all
// share one time. null until it has
export function settledAt() {
  return sql<Date | null>`(
    select max(${ledgerEntries.createdAt})
    from ${ledgerEntries}
    where ${ledgerEntries.engagementId} = ${engagements.id}
      and ${ledgerEntries.type} in ('payout', 'platform_fee', 'refund')
      and ${ledgerEntries.paymentOrderId} is null
  )`.mapWith(ledgerEntries.createdAt)
}

// split, both a payout and a refund, comes with disputes (phase 10)
export function settlementOf(settled: {
  platformFee: number
  payout: number
  refund: number
  settledAt: Date | null
}) {
  if (!settled.settledAt) return null
  return {
    type:
      settled.payout && settled.refund
        ? ('split' as const)
        : settled.payout
          ? ('full_payout' as const)
          : ('full_refund' as const),
    platform_fee: settled.platformFee,
    payout: settled.payout,
    refund: settled.refund,
    settled_at: settled.settledAt,
  }
}

// A transition's alsoWrite. The amounts come from the escrow balance as read
// before the batch, so the balance ends at 0 whatever the reward is now. Only
// the transition itself can change that balance in between: the other writes
// to the ledger are fund, which needs PENDING_PAYMENT, and a late payment,
// whose escrow_in and refund go in together and cancel out
export function settle(
  type: 'full_payout' | 'full_refund',
  {
    db,
    engagement,
    escrowBalance,
    now,
    happened,
  }: {
    db: Db
    engagement: { id: string }
    escrowBalance: number
    now: Date
    happened: SQL
  }
): BatchItem<'sqlite'>[] {
  // Engagements funded by simulate-payment have no escrow_in.
  // They settle with nothing written rather than a balance below 0
  if (escrowBalance <= 0) return []

  const { platformFee, payout } = payoutOf(escrowBalance)

  const entries =
    type === 'full_payout'
      ? [
          { type: 'payout' as const, amount: payout },
          { type: 'platform_fee' as const, amount: platformFee },
        ]
      : [{ type: 'refund' as const, amount: escrowBalance }]

  // A balance of 1 to 3 rounds the fee to 0, and the ledger only takes
  // amounts above 0
  return entries
    .filter((entry) => entry.amount > 0)
    .map((entry) =>
      insertWhere(
        db,
        ledgerEntries,
        { engagementId: engagement.id, ...entry, createdAt: now },
        happened
      )
    )
}
