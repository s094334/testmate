// engagementMachine: the only place that writes engagements.status.
// Each transition says the status it starts from, the side that may ask for
// it and the status it ends in, as in PRD's table of transitions.
import {
  and,
  eq,
  exists,
  gt,
  isNotNull,
  isNull,
  lte,
  type SQL,
} from 'drizzle-orm'
import type { BatchItem } from 'drizzle-orm/batch'
import type { SQLiteColumn } from 'drizzle-orm/sqlite-core'
import { ndaVersion } from '../../../shared/nda'
import { insertWhere, isUniqueViolation, saveTogether, type Db } from '../../db'
import {
  engagementEvents,
  engagements,
  ndaSignatures,
  type engagementStatuses,
} from '../../db/schema'
import { findEngagement } from './engagement'
import { findParties, sideOf, type Side } from './parties'

type EngagementStatus = (typeof engagementStatuses)[number]
type EngagementRow = typeof engagements.$inferSelect

const day = 24 * 60 * 60 * 1000

type Transition = {
  from: EngagementStatus
  to: EngagementStatus
  // 'system' for a change no user asks for, such as a payment notice.
  // 'either' for one that whichever side acts second brings about, such as
  // a dispute both sides agreed on
  by: Side | 'system' | 'either'
  // The 409 message when the status is not `from`
  notAllowed: string
  // A deadline the transition must come before; from that moment the
  // deadline job (phase 9) takes the engagement elsewhere
  before?: {
    column:
      'ndaDueAt' | 'paymentDueAt' | 'startDueAt' | 'reportDueAt' | 'reviewDueAt'
    passed: string
    // INVALID_STATE when left out
    code?: 'REPORT_OVERDUE'
  }
  // A deadline that must have passed, for a transition that answers it
  after?: { column: 'reportDueAt'; notYet: string }
  // A column that must still be empty, for a change that keeps the status
  // and can only happen once
  once?: { column: 'environmentProvidedAt'; done: string }
  // A column an earlier step must have set, and the 409 when it has not
  needs?: {
    column: 'environmentProvidedAt'
    code: 'ENVIRONMENT_NOT_PROVIDED'
    missing: string
  }
  // Columns changed along with the status. The engagement is as read before
  // the batch
  set?: (
    now: Date,
    project: { reportDays: number; endDate: string },
    engagement: EngagementRow
  ) => Partial<typeof engagements.$inferInsert>
  // Other rows written in the same batch. Each one has to hold `happened`,
  // so it is written only when the transition is
  alsoWrite?: (args: {
    db: Db
    engagement: EngagementRow
    now: Date
    happened: SQL
  }) => BatchItem<'sqlite'>[]
  // Unique columns among those rows: a clash is a 409, not a 500
  uniqueColumns?: SQLiteColumn[]
}

export const transitions = {
  signNda: {
    from: 'PENDING_NDA',
    to: 'PENDING_PAYMENT',
    by: 'tester',
    notAllowed: '這筆合作目前不能簽署保密協議',
    before: { column: 'ndaDueAt', passed: '已經超過簽署期限' },
    set: (now) => ({ paymentDueAt: new Date(now.getTime() + 3 * day) }),
    alsoWrite: ({ db, engagement, now, happened }) => [
      insertWhere(
        db,
        ndaSignatures,
        {
          engagementId: engagement.id,
          testerId: engagement.testerId,
          version: ndaVersion,
          signedAt: now,
        },
        happened
      ),
    ],
    uniqueColumns: [ndaSignatures.engagementId],
  },
  // For now only from POST /api/engagements/{id}/simulate-payment, which
  // stands in for 藍新's payment notice. Without the ledger yet, no escrow_in
  // is written. TODO: write escrow_in in the same batch once there is a ledger
  fund: {
    from: 'PENDING_PAYMENT',
    to: 'FUNDED',
    by: 'system',
    notAllowed: '這筆合作目前不能付款',
    before: { column: 'paymentDueAt', passed: '已經超過付款期限' },
    set: (now) => ({
      fundedAt: now,
      startDueAt: new Date(now.getTime() + 7 * day),
    }),
  },
  provideEnvironment: {
    from: 'FUNDED',
    to: 'FUNDED',
    by: 'owner',
    notAllowed: '這筆合作目前不能提供測試環境',
    before: { column: 'startDueAt', passed: '已經超過開始測試期限' },
    once: { column: 'environmentProvidedAt', done: '已經提供過測試環境' },
    set: (now) => ({ environmentProvidedAt: now }),
  },
  start: {
    from: 'FUNDED',
    to: 'TESTING',
    by: 'tester',
    notAllowed: '這筆合作目前不能開始測試',
    before: { column: 'startDueAt', passed: '已經超過開始測試期限' },
    needs: {
      column: 'environmentProvidedAt',
      code: 'ENVIRONMENT_NOT_PROVIDED',
      missing: '負責人還沒提供測試環境',
    },
    set: (now, project) => ({
      reportDueAt: new Date(now.getTime() + project.reportDays * day),
    }),
  },
  // The snapshot of the report is read before the batch, so its writes are
  // added by worker/engagements/submit-report.ts as alsoWrite
  submitReport: {
    from: 'TESTING',
    to: 'SUBMITTED',
    by: 'tester',
    notAllowed: '這筆合作目前不能送出報告',
    // Until the owner extends it (API.md 38), which sets a new report_due_at.
    // The deadline job that sets report_overdue_at does not exist yet
    before: {
      column: 'reportDueAt',
      passed: '報告已逾期，負責人延期前不能送出',
      code: 'REPORT_OVERDUE',
    },
    // Worked out again on every submission
    set: (now, project) => ({
      reviewDueAt: notBeforeEndDate(now.getTime() + 3 * day, project.endDate),
    }),
  },
  // Past review_due_at the deadline job (phase 9, not there yet) approves
  // it; the owner may still approve first, the outcome is the same.
  // Without the ledger yet, nothing is paid out: no payout or platform fee
  // is written, as with fund. TODO: pay out in the same batch (phase 7)
  approve: {
    from: 'SUBMITTED',
    to: 'COMPLETED',
    by: 'owner',
    notAllowed: '這筆合作目前不能驗收',
    set: (now) => ({ ratingDueAt: new Date(now.getTime() + 7 * day) }),
  },
  // The 1st and 2nd time. The rejection itself and the report back to
  // draft are added by worker/engagements/reject.ts as alsoWrite
  reject: {
    from: 'SUBMITTED',
    to: 'TESTING',
    by: 'owner',
    notAllowed: '這筆合作目前不能退回報告',
    before: { column: 'reviewDueAt', passed: '已經超過驗收期限' },
    set: (now, project, engagement) => ({
      reportDueAt: new Date(now.getTime() + project.reportDays * day),
      rejectionCount: engagement.rejectionCount + 1,
    }),
  },
  // The 3rd time: rejection_count stays at 2, so after a continue the next
  // rejection is a dispute again. The rejection and the new dispute are
  // added by worker/engagements/reject.ts as alsoWrite. The report stays
  // submitted until the two sides choose continue
  rejectToDispute: {
    from: 'SUBMITTED',
    to: 'DISPUTED',
    by: 'owner',
    notAllowed: '這筆合作目前不能退回報告',
    before: { column: 'reviewDueAt', passed: '已經超過驗收期限' },
  },
  // When both sides choose the same (API.md 31). The choice, the dispute's
  // result and, for continue, the report back to draft are added by
  // worker/engagements/choose-dispute.ts
  disputeContinue: {
    from: 'DISPUTED',
    to: 'TESTING',
    by: 'either',
    notAllowed: '這筆合作目前不在爭議處理中',
    set: (now, project) => ({
      reportDueAt: new Date(now.getTime() + project.reportDays * day),
    }),
  },
  // Without the ledger yet, nothing is paid out, as with approve.
  // TODO: full_payout in the same batch (phase 7)
  disputeComplete: {
    from: 'DISPUTED',
    to: 'COMPLETED',
    by: 'either',
    notAllowed: '這筆合作目前不在爭議處理中',
    set: (now) => ({ ratingDueAt: new Date(now.getTime() + 7 * day) }),
  },
  // Without the ledger yet, nothing is refunded, as with refund.
  // TODO: full_refund in the same batch (phase 7)
  disputeTerminate: {
    from: 'DISPUTED',
    to: 'REFUNDED',
    by: 'either',
    notAllowed: '這筆合作目前不在爭議處理中',
  },
  // API.md 38 and 39 ask for report_overdue_at, which the deadline job
  // (phase 9, not there yet) sets a few minutes after report_due_at. Until
  // then a passed report_due_at counts as overdue, as for submitReport.
  // The job refunds once overdue_decision_due_at passes; nothing stops the
  // owner before that yet. TODO: add it to `before` with the job
  //
  // The new report_due_at comes from the body, so
  // worker/engagements/extend-deadline.ts adds it to `set`
  //
  // Unlike API.md 38, the owner may extend any number of times;
  // deadline_extended is only a record
  extendDeadline: {
    from: 'TESTING',
    to: 'TESTING',
    by: 'owner',
    notAllowed: '這筆合作目前不能延後報告期限',
    after: { column: 'reportDueAt', notYet: '報告還沒有逾期' },
    set: () => ({ reportOverdueAt: null, deadlineExtended: true }),
  },
  // Without the ledger yet, nothing is refunded: no refund is written and
  // settlement stays null, as with approve. TODO: write the full refund in
  // the same batch once there is a ledger (phase 7)
  refund: {
    from: 'TESTING',
    to: 'REFUNDED',
    by: 'owner',
    notAllowed: '這筆合作目前不能退款',
    after: { column: 'reportDueAt', notYet: '報告還沒有逾期' },
  },
} satisfies Record<string, Transition>

// `time`, or the end of end_date in Taiwan when that is later
// (23:59:59 there is 15:59:59 UTC)
export function notBeforeEndDate(time: number, endDate: string) {
  return new Date(
    Math.max(time, new Date(`${endDate}T15:59:59.000Z`).getTime())
  )
}

// The 409 to answer with, or null when the transition can happen
export function conflictOf(
  transition: Transition,
  engagement: EngagementRow,
  now: Date
) {
  if (engagement.status !== transition.from) {
    return { code: 'INVALID_STATE' as const, message: transition.notAllowed }
  }
  if (
    transition.before &&
    (engagement[transition.before.column]?.getTime() ?? 0) <= now.getTime()
  ) {
    return {
      code: transition.before.code ?? ('INVALID_STATE' as const),
      message: transition.before.passed,
    }
  }
  if (
    transition.after &&
    (engagement[transition.after.column]?.getTime() ?? Infinity) > now.getTime()
  ) {
    return { code: 'INVALID_STATE' as const, message: transition.after.notYet }
  }
  if (transition.once && engagement[transition.once.column]) {
    return { code: 'INVALID_STATE' as const, message: transition.once.done }
  }
  if (transition.needs && !engagement[transition.needs.column]) {
    return { code: transition.needs.code, message: transition.needs.missing }
  }
  return null
}

function refused(
  status: 403 | 404 | 409,
  code:
    | 'FORBIDDEN'
    | 'NOT_FOUND'
    | 'INVALID_STATE'
    | 'ENVIRONMENT_NOT_PROVIDED'
    | 'REPORT_OVERDUE',
  message: string
) {
  return { error: { status, code, message } }
}

// Gives the engagement after the transition, or the error to answer with.
// userId is the user asking, left out only for a transition by 'system'.
// A mix-up is a 403 either way: a user never passes as 'system', and without
// a user there is no side to match an owner or tester transition
export async function runTransition(
  db: Db,
  transition: Transition,
  id: string,
  userId?: string
) {
  const now = new Date()
  const parties = await findParties(db, id)

  if (!parties) return refused(404, 'NOT_FOUND', '找不到這筆合作')
  const actor = userId === undefined ? 'system' : sideOf(parties, userId)
  if (
    actor === null ||
    (transition.by === 'either' ? actor === 'system' : actor !== transition.by)
  ) {
    return refused(403, 'FORBIDDEN', '沒有權限')
  }

  const conflict = conflictOf(transition, parties.engagement, now)
  if (conflict) return refused(409, conflict.code, conflict.message)

  const eventId = crypto.randomUUID()
  try {
    await saveTogether(
      db,
      transitionWrites(db, transition, { parties, now, actor, eventId })
    )
  } catch (err) {
    if (
      transition.uniqueColumns?.some((column) => isUniqueViolation(err, column))
    ) {
      return refused(409, 'INVALID_STATE', transition.notAllowed)
    }
    throw err
  }

  const [event] = await db
    .select({ id: engagementEvents.id })
    .from(engagementEvents)
    .where(eq(engagementEvents.id, eventId))

  // Nothing was written: something changed after the check above
  if (!event) {
    const latest = await findParties(db, id)
    const conflict = latest && conflictOf(transition, latest.engagement, now)
    return conflict
      ? refused(409, conflict.code, conflict.message)
      : refused(409, 'INVALID_STATE', transition.notAllowed)
  }

  const engagement = await findEngagement(db, id)
  if (!engagement) throw new Error(`Engagement ${id} disappeared`)
  return { engagement }
}

// The writes of a transition, for runTransition, or for a caller that needs
// other writes before them in the same batch (a dispute choice). Whether
// actor may ask for it is checked by the caller.
// The checks before the batch are read earlier, and the status can change in
// between: a second press, the deadline job. So the event goes first, only
// if the engagement is still as checked and `when` holds; every other write
// holds that the event is there, which a fresh id can only be when this
// batch wrote it. Either all of them happen or none: a batch is one
// transaction
export function transitionWrites(
  db: Db,
  transition: Transition,
  {
    parties,
    now,
    actor,
    eventId,
    when,
  }: {
    parties: NonNullable<Awaited<ReturnType<typeof findParties>>>
    now: Date
    actor: Side | 'system'
    eventId: string
    when?: SQL
  }
): BatchItem<'sqlite'>[] {
  const id = parties.engagement.id
  const happened = exists(
    db
      .select({ id: engagementEvents.id })
      .from(engagementEvents)
      .where(eq(engagementEvents.id, eventId))
  )

  return [
    insertWhere(
      db,
      engagementEvents,
      {
        id: eventId,
        engagementId: id,
        fromStatus: transition.from,
        toStatus: transition.to,
        actor,
        createdAt: now,
      },
      exists(
        db
          .select({ id: engagements.id })
          .from(engagements)
          .where(
            and(
              eq(engagements.id, id),
              eq(engagements.status, transition.from),
              transition.before &&
                gt(engagements[transition.before.column], now),
              transition.after &&
                lte(engagements[transition.after.column], now),
              transition.once && isNull(engagements[transition.once.column]),
              transition.needs &&
                isNotNull(engagements[transition.needs.column]),
              when
            )
          )
      )
    ),
    ...(transition.alsoWrite?.({
      db,
      engagement: parties.engagement,
      now,
      happened,
    }) ?? []),
    db
      .update(engagements)
      .set({
        ...transition.set?.(now, parties, parties.engagement),
        status: transition.to,
        updatedAt: now,
      })
      .where(
        and(
          eq(engagements.id, id),
          eq(engagements.status, transition.from),
          happened
        )
      ),
  ]
}

// Choosing an application (API.md 17) makes the engagement, so its first
// status and event come from here too. Both are written only if `condition`
// holds; the caller adds its own writes to the same batch
export function createEngagement(
  db: Db,
  engagement: Pick<
    typeof engagements.$inferInsert,
    'id' | 'projectId' | 'testerId' | 'applicationId'
  > & { id: string },
  now: Date,
  condition: SQL
) {
  return [
    insertWhere(
      db,
      engagements,
      {
        ...engagement,
        status: 'PENDING_NDA',
        ndaDueAt: new Date(now.getTime() + 7 * day),
        createdAt: now,
        updatedAt: now,
      },
      condition
    ),
    insertWhere(
      db,
      engagementEvents,
      {
        engagementId: engagement.id,
        fromStatus: null,
        toStatus: 'PENDING_NDA',
        actor: 'owner',
        createdAt: now,
      },
      exists(
        db
          .select({ id: engagements.id })
          .from(engagements)
          .where(eq(engagements.id, engagement.id))
      )
    ),
  ]
}
