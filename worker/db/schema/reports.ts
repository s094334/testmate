import { sql } from 'drizzle-orm'
import {
  check,
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
  unique,
} from 'drizzle-orm/sqlite-core'
import { id, oneOf, timestamp } from './columns'
import { engagements } from './engagements'

// The values are codes; the words on screen (致命, 無法穩定重置…) live in the
// frontend
export const reportStatuses = ['draft', 'submitted'] as const
export const resultOutcomes = ['pass', 'fail'] as const
export const issueTypes = [
  'bug',
  'localization',
  'suggestion',
  'ux',
  'performance',
  'other',
] as const
// 致命, 嚴重, 一般, 輕微
export const issueSeverities = ['critical', 'major', 'normal', 'minor'] as const
// 每次都會發生, 偶爾才發生, 無法穩定重置
export const issueFrequencies = [
  'always',
  'sometimes',
  'hard_to_reproduce',
] as const
export const languageIssueTypes = ['typo', 'truncated', 'unnatural'] as const
export const attachmentMimeTypes = [
  'image/png',
  'image/jpeg',
  'image/webp',
  'video/mp4',
  'video/webm',
  'video/quicktime',
] as const

// 95 MB, under the 100 MB a request can carry on the Workers free plan
export const attachmentMaxSize = 95 * 1024 * 1024

// The tester's report of one engagement: the draft they are writing. What
// the owner reads is the latest of report_submissions instead, so a draft
// changed after a rejection never shows until it is sent again.
export const testReports = sqliteTable(
  'test_reports',
  {
    id: id(),
    // restrict: submissions and rejections are records that have to stay
    engagementId: text('engagement_id')
      .notNull()
      .unique()
      .references(() => engagements.id, { onDelete: 'restrict' }),
    status: text('status', { enum: reportStatuses }).notNull().default('draft'),
    // 測試環境 of the whole report: device, OS version, App version
    environment: text('environment'),
    // The highest issue number ever given. A deleted issue's number is never
    // given again, so a link in an earlier submission cannot point at a new one
    lastIssueNo: integer('last_issue_no').notNull().default(0),
    // The last time the draft was saved (已儲存), null until the first save
    savedAt: timestamp('saved_at'),
    createdAt: timestamp('created_at')
      .notNull()
      .$defaultFn(() => new Date()),
    updatedAt: timestamp('updated_at')
      .notNull()
      .$defaultFn(() => new Date())
      .$onUpdate(() => new Date()),
  },
  (table) => [
    check('test_reports_status_values', oneOf(table.status, reportStatuses)),
    check(
      'test_reports_last_issue_no_not_negative',
      sql`${table.lastIssueNo} >= 0`
    ),
  ]
)

// One row of 測試結果, added by the tester: 測試項目, 詳細步驟, 結果 and
// 通過與否. Every text may be empty in a draft; sending checks them
export const reportResults = sqliteTable(
  'report_results',
  {
    id: id(),
    reportId: text('report_id')
      .notNull()
      .references(() => testReports.id, { onDelete: 'cascade' }),
    sortOrder: integer('sort_order').notNull(),
    title: text('title'),
    steps: text('steps'),
    actualResult: text('actual_result'),
    // null: not chosen yet
    result: text('result', { enum: resultOutcomes }),
  },
  (table) => [
    index('report_results_report_id_index').on(table.reportId),
    check('report_results_result_values', oneOf(table.result, resultOutcomes)),
  ]
)

// A bug of the report, known by its number no (BUG 01). Which fields a type
// uses is checked when the report is sent, not here
export const reportIssues = sqliteTable(
  'report_issues',
  {
    id: id(),
    reportId: text('report_id')
      .notNull()
      .references(() => testReports.id, { onDelete: 'cascade' }),
    no: integer('no').notNull(),
    type: text('type', { enum: issueTypes }).notNull(),
    severity: text('severity', { enum: issueSeverities })
      .notNull()
      .default('normal'),
    frequency: text('frequency', { enum: issueFrequencies })
      .notNull()
      .default('always'),
    // Every type but localization
    title: text('title'),
    steps: text('steps'),
    // 環境 of this bug; optional for localization
    environment: text('environment'),
    // localization only
    screenLocation: text('screen_location'),
    originalText: text('original_text'),
    languageIssueType: text('language_issue_type', {
      enum: languageIssueTypes,
    }),
    suggestedText: text('suggested_text'),
    createdAt: timestamp('created_at')
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [
    unique().on(table.reportId, table.no),
    check('report_issues_no_positive', sql`${table.no} > 0`),
    check('report_issues_type_values', oneOf(table.type, issueTypes)),
    check(
      'report_issues_severity_values',
      oneOf(table.severity, issueSeverities)
    ),
    check(
      'report_issues_frequency_values',
      oneOf(table.frequency, issueFrequencies)
    ),
    check(
      'report_issues_language_issue_type_values',
      oneOf(table.languageIssueType, languageIssueTypes)
    ),
  ]
)

// 相關 bug: a result can name several bugs and a bug can be named by several
// results. Kept by the bug's id, not its number, so it never points at the
// wrong bug; deleting a bug takes its links with it
export const reportResultIssues = sqliteTable(
  'report_result_issues',
  {
    resultId: text('result_id')
      .notNull()
      .references(() => reportResults.id, { onDelete: 'cascade' }),
    issueId: text('issue_id')
      .notNull()
      .references(() => reportIssues.id, { onDelete: 'cascade' }),
  },
  (table) => [
    primaryKey({ columns: [table.resultId, table.issueId] }),
    index('report_result_issues_issue_id_index').on(table.issueId),
  ]
)

// A file the tester uploaded, kept in R2 under r2_key. It belongs to the
// engagement and is put on a bug when the draft is saved; taking it off a
// bug keeps the file, as an earlier submission may still show it
export const attachments = sqliteTable(
  'attachments',
  {
    id: id(),
    // restrict: the file in R2 is only found through this row
    engagementId: text('engagement_id')
      .notNull()
      .references(() => engagements.id, { onDelete: 'restrict' }),
    // engagements/{engagement_id}/{id}, made by the Worker, never by the user
    r2Key: text('r2_key').notNull().unique(),
    // As the tester's device named it; only shown and sent back
    fileName: text('file_name').notNull(),
    mimeType: text('mime_type', { enum: attachmentMimeTypes }).notNull(),
    size: integer('size').notNull(),
    createdAt: timestamp('created_at')
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [
    index('attachments_engagement_id_index').on(table.engagementId),
    check(
      'attachments_mime_type_values',
      oneOf(table.mimeType, attachmentMimeTypes)
    ),
    check(
      'attachments_size_range',
      sql`${table.size} between 1 and ${sql.raw(String(attachmentMaxSize))}`
    ),
  ]
)

// The files on a bug, in the order the tester added them (at most 10 a bug)
export const reportIssueAttachments = sqliteTable(
  'report_issue_attachments',
  {
    issueId: text('issue_id')
      .notNull()
      .references(() => reportIssues.id, { onDelete: 'cascade' }),
    // restrict: a file stays while anything shows it
    attachmentId: text('attachment_id')
      .notNull()
      .references(() => attachments.id, { onDelete: 'restrict' }),
    sortOrder: integer('sort_order').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.issueId, table.attachmentId] }),
    index('report_issue_attachments_attachment_id_index').on(
      table.attachmentId
    ),
  ]
)

// What was sent each time, kept as it was: the owner and 問題列表 read the
// latest. content is the report as JSON text, the shape GET .../report
// gives; it is read in the Worker, not queried in SQL
export const reportSubmissions = sqliteTable(
  'report_submissions',
  {
    id: id(),
    reportId: text('report_id')
      .notNull()
      .references(() => testReports.id, { onDelete: 'restrict' }),
    // 1 for the first time it was sent, then 2, 3…
    no: integer('no').notNull(),
    content: text('content').notNull(),
    submittedAt: timestamp('submitted_at')
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [
    unique().on(table.reportId, table.no),
    check('report_submissions_no_positive', sql`${table.no} > 0`),
  ]
)

// The files a submission shows, so whether the owner may open one is a
// lookup rather than a search through content
export const reportSubmissionAttachments = sqliteTable(
  'report_submission_attachments',
  {
    submissionId: text('submission_id')
      .notNull()
      .references(() => reportSubmissions.id, { onDelete: 'restrict' }),
    attachmentId: text('attachment_id')
      .notNull()
      .references(() => attachments.id, { onDelete: 'restrict' }),
  },
  (table) => [
    primaryKey({ columns: [table.submissionId, table.attachmentId] }),
    index('report_submission_attachments_attachment_id_index').on(
      table.attachmentId
    ),
  ]
)

// Every time the owner sent the report back (退回修改), with the reason
// they wrote. The tester reads them with the draft (API.md 28), and the
// email to the tester carries the reason too
export const reportRejections = sqliteTable(
  'report_rejections',
  {
    id: id(),
    reportId: text('report_id')
      .notNull()
      .references(() => testReports.id, { onDelete: 'restrict' }),
    // 1 for the first time, then 2, 3…; the 3rd starts a dispute, and a
    // dispute's continue can lead to more
    no: integer('no').notNull(),
    reason: text('reason').notNull(),
    createdAt: timestamp('created_at')
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [
    unique().on(table.reportId, table.no),
    check('report_rejections_no_positive', sql`${table.no} > 0`),
  ]
)
