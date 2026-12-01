import { sql } from 'drizzle-orm'
import {
  check,
  index,
  integer,
  sqliteTable,
  text,
  unique,
} from 'drizzle-orm/sqlite-core'
import { users } from './accounts'
import { id, timestamp } from './columns'
import { engagements } from './engagements'

// One side's rating of the other after an engagement is COMPLETED.
// published_at is not stored: a rating can only be sent or changed before
// the engagement's rating_due_at, so every rating turns public at that moment
export const ratings = sqliteTable(
  'ratings',
  {
    id: id(),
    engagementId: text('engagement_id')
      .notNull()
      .references(() => engagements.id, { onDelete: 'restrict' }),
    raterId: text('rater_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    // The other side, kept here so a profile's ratings need no join through
    // the engagement and project
    rateeId: text('ratee_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    score: integer('score').notNull(),
    comment: text('comment').notNull().default(''),
    submittedAt: timestamp('submitted_at')
      .notNull()
      .$defaultFn(() => new Date()),
    updatedAt: timestamp('updated_at')
      .notNull()
      .$defaultFn(() => new Date())
      .$onUpdate(() => new Date()),
  },
  (table) => [
    // The rater tells the side, so this is one rating per side
    unique().on(table.engagementId, table.raterId),
    index('ratings_ratee_id_index').on(table.rateeId),
    check('ratings_score_range', sql`${table.score} between 1 and 5`),
  ]
)
