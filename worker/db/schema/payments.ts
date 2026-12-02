import { sql } from 'drizzle-orm'
import {
  check,
  index,
  integer,
  sqliteTable,
  text,
  uniqueIndex,
} from 'drizzle-orm/sqlite-core'
import { id, oneOf, timestamp } from './columns'
import { engagements } from './engagements'

export const paymentOrderStatuses = ['pending', 'paid', 'failed'] as const

// escrow_in: the owner's payment goes into escrow; payout: to the tester;
// platform_fee: the platform's cut; refund: back to the owner
export const ledgerEntryTypes = [
  'escrow_in',
  'payout',
  'platform_fee',
  'refund',
] as const

// One NewebPay payment the owner starts for an engagement. Paying again
// makes another order, so an engagement can have several, but at most one
// pending. Not "one paid order per engagement": a late payment (the engagement
// was cancelled, or another order already paid) is still marked paid and refunded
export const paymentOrders = sqliteTable(
  'payment_orders',
  {
    id: id(),
    // restrict: a payment is a record that has to stay
    engagementId: text('engagement_id')
      .notNull()
      .references(() => engagements.id, { onDelete: 'restrict' }),
    // NewebPay's MerchantOrderNo: at most 30 letters, digits and underscores.
    // Only the length is checked here, as matching characters is written
    // differently in SQLite and PostgreSQL; the code that makes it keeps to the rest
    merchantOrderNo: text('merchant_order_no').notNull().unique(),
    // New Taiwan dollars, the project's reward when the order was made
    amount: integer('amount').notNull(),
    status: text('status', { enum: paymentOrderStatuses })
      .notNull()
      .default('pending'),
    // NewebPay's TradeNo, given by the payment notice
    tradeNo: text('trade_no'),
    createdAt: timestamp('created_at')
      .notNull()
      .$defaultFn(() => new Date()),
    paidAt: timestamp('paid_at'),
  },
  (table) => [
    index('payment_orders_engagement_id_index').on(table.engagementId),
    // Starting payment twice at the same moment makes the second insert fail.
    // A partial unique index; PostgreSQL has the same (CREATE UNIQUE INDEX … WHERE)
    uniqueIndex('payment_orders_one_pending_per_engagement')
      .on(table.engagementId)
      .where(sql`${table.status} = 'pending'`),
    check(
      'payment_orders_merchant_order_no_length',
      sql`length(${table.merchantOrderNo}) between 1 and 30`
    ),
    check('payment_orders_amount_positive', sql`${table.amount} > 0`),
    check(
      'payment_orders_status_values',
      oneOf(table.status, paymentOrderStatuses)
    ),
    check(
      'payment_orders_paid_at_only_when_paid',
      sql`(${table.paidAt} is not null) = (${table.status} = 'paid')`
    ),
  ]
)

// One movement of an engagement's money. Rows are only ever added, never
// changed or deleted; the escrow balance is summed from them, not stored
export const ledgerEntries = sqliteTable(
  'ledger_entries',
  {
    id: id(),
    // restrict: the ledger is a record that has to stay
    engagementId: text('engagement_id')
      .notNull()
      .references(() => engagements.id, { onDelete: 'restrict' }),
    type: text('type', { enum: ledgerEntryTypes }).notNull(),
    // New Taiwan dollars, always positive; the type says which way it goes
    amount: integer('amount').notNull(),
    // The order an escrow_in (or a late payment's refund) came from
    paymentOrderId: text('payment_order_id').references(
      () => paymentOrders.id,
      { onDelete: 'restrict' }
    ),
    createdAt: timestamp('created_at')
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [
    index('ledger_entries_engagement_id_index').on(table.engagementId),
    // A payment notice that comes twice cannot put the money in escrow twice.
    // Rows without an order never clash, as NULLs are not equal
    uniqueIndex('ledger_entries_one_type_per_payment_order').on(
      table.paymentOrderId,
      table.type
    ),
    check('ledger_entries_amount_positive', sql`${table.amount} > 0`),
    check('ledger_entries_type_values', oneOf(table.type, ledgerEntryTypes)),
  ]
)
