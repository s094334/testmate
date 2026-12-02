import { z } from '@hono/zod-openapi'
import { and, asc, eq, max, sql, type SQL } from 'drizzle-orm'
import { alias } from 'drizzle-orm/sqlite-core'
import { insertWhere, type Db } from '../../db'
import {
  attachmentMimeTypes,
  attachments,
  issueFrequencies,
  issueSeverities,
  issueTypes,
  languageIssueTypes,
  reportIssueAttachments,
  reportIssues,
  reportRejections,
  reportResultIssues,
  reportResults,
  reportStatuses,
  reportSubmissions,
  resultOutcomes,
  testReports,
} from '../../db/schema'

export const attachmentSchema = z.object({
  id: z.uuid(),
  file_name: z.string(),
  mime_type: z.enum(attachmentMimeTypes),
  size: z.int(),
})

// What a submission keeps in report_submissions.content, as JSON
const reportContentSchema = z.object({
  environment: z.string().nullable(),
  results: z.array(
    z.object({
      id: z.uuid(),
      title: z.string().nullable(),
      steps: z.string().nullable(),
      actual_result: z.string().nullable(),
      result: z.enum(resultOutcomes).nullable(),
      issue_nos: z.array(z.int()),
    })
  ),
  issues: z.array(
    z.object({
      id: z.uuid(),
      no: z.int(),
      type: z.enum(issueTypes),
      severity: z.enum(issueSeverities),
      frequency: z.enum(issueFrequencies),
      title: z.string().nullable(),
      environment: z.string().nullable(),
      steps: z.string().nullable(),
      screen_location: z.string().nullable(),
      original_text: z.string().nullable(),
      language_issue_type: z.enum(languageIssueTypes).nullable(),
      suggested_text: z.string().nullable(),
      attachments: z.array(attachmentSchema),
      created_at: z.iso.datetime(),
    })
  ),
})

export type ReportContent = z.infer<typeof reportContentSchema>

export function parseContent(content: string) {
  return reportContentSchema.parse(JSON.parse(content))
}

export const testReportSchema = reportContentSchema.extend({
  status: z.enum(reportStatuses),
  saved_at: z.iso.datetime().nullable(),
  submitted_at: z.iso.datetime().nullable(),
  // The number the tester's next new issue takes; null for the owner
  next_issue_no: z.int().nullable(),
  // Every time the owner sent it back, the first one first; null for the
  // owner, who wrote them
  rejections: z
    .array(
      z.object({
        no: z.int(),
        reason: z.string(),
        created_at: z.iso.datetime(),
      })
    )
    .nullable(),
})

export type TestReport = z.infer<typeof testReportSchema>

const latest = alias(reportSubmissions, 'latest')

// The report row with its latest submission, if it was ever sent
async function findReport(db: Db, engagementId: string) {
  const [row] = await db
    .select({ report: testReports, submission: reportSubmissions })
    .from(testReports)
    .leftJoin(
      reportSubmissions,
      and(
        eq(reportSubmissions.reportId, testReports.id),
        eq(
          reportSubmissions.no,
          db
            .select({ no: max(latest.no) })
            .from(latest)
            .where(eq(latest.reportId, testReports.id))
        )
      )
    )
    .where(eq(testReports.engagementId, engagementId))
  return row
}

// The draft as the tester has it. Before the first save there is no row,
// and the report is an empty draft
export async function findDraft(
  db: Db,
  engagementId: string
): Promise<TestReport> {
  const row = await findReport(db, engagementId)
  if (!row) {
    return {
      status: 'draft',
      environment: null,
      results: [],
      issues: [],
      saved_at: null,
      submitted_at: null,
      next_issue_no: 1,
      rejections: [],
    }
  }

  const { report, submission } = row
  const rejections = await db
    .select({
      no: reportRejections.no,
      reason: reportRejections.reason,
      createdAt: reportRejections.createdAt,
    })
    .from(reportRejections)
    .where(eq(reportRejections.reportId, report.id))
    .orderBy(asc(reportRejections.no))
  return {
    status: report.status,
    ...(await contentOf(db, report)),
    saved_at: report.savedAt?.toISOString() ?? null,
    submitted_at: submission?.submittedAt.toISOString() ?? null,
    next_issue_no: report.lastIssueNo + 1,
    rejections: rejections.map((rejection) => ({
      no: rejection.no,
      reason: rejection.reason,
      created_at: rejection.createdAt.toISOString(),
    })),
  }
}

// What the owner reads: the latest submission, never the draft. After a
// rejection the status is draft again and the content is still what was sent
export async function findShownReport(
  db: Db,
  engagementId: string
): Promise<TestReport> {
  const row = await findReport(db, engagementId)
  const content: ReportContent = row?.submission
    ? parseContent(row.submission.content)
    : { environment: null, results: [], issues: [] }

  return {
    status: row?.report.status ?? 'draft',
    ...content,
    saved_at: null,
    submitted_at: row?.submission?.submittedAt.toISOString() ?? null,
    next_issue_no: null,
    rejections: null,
  }
}

// The draft's content, the shape a submission keeps. 送出報告 (API.md 35)
// saves this as report_submissions.content
export async function contentOf(
  db: Db,
  report: Pick<typeof testReports.$inferSelect, 'id' | 'environment'>
): Promise<ReportContent> {
  const results = await db
    .select()
    .from(reportResults)
    .where(eq(reportResults.reportId, report.id))
    .orderBy(asc(reportResults.sortOrder))

  const links = await db
    .select({ resultId: reportResultIssues.resultId, no: reportIssues.no })
    .from(reportResultIssues)
    .innerJoin(reportIssues, eq(reportIssues.id, reportResultIssues.issueId))
    .where(eq(reportIssues.reportId, report.id))
    .orderBy(asc(reportIssues.no))

  const issues = await db
    .select()
    .from(reportIssues)
    .where(eq(reportIssues.reportId, report.id))
    .orderBy(asc(reportIssues.no))

  const files = await db
    .select({
      issueId: reportIssueAttachments.issueId,
      attachment: attachments,
    })
    .from(reportIssueAttachments)
    .innerJoin(
      reportIssues,
      eq(reportIssues.id, reportIssueAttachments.issueId)
    )
    .innerJoin(
      attachments,
      eq(attachments.id, reportIssueAttachments.attachmentId)
    )
    .where(eq(reportIssues.reportId, report.id))
    .orderBy(asc(reportIssueAttachments.sortOrder))

  return {
    environment: report.environment,
    results: results.map((result) => ({
      id: result.id,
      title: result.title,
      steps: result.steps,
      actual_result: result.actualResult,
      result: result.result,
      issue_nos: links
        .filter((link) => link.resultId === result.id)
        .map((link) => link.no),
    })),
    issues: issues.map((issue) => ({
      id: issue.id,
      no: issue.no,
      type: issue.type,
      severity: issue.severity,
      frequency: issue.frequency,
      title: issue.title,
      environment: issue.environment,
      steps: issue.steps,
      screen_location: issue.screenLocation,
      original_text: issue.originalText,
      language_issue_type: issue.languageIssueType,
      suggested_text: issue.suggestedText,
      attachments: files
        .filter((file) => file.issueId === issue.id)
        .map(({ attachment }) => ({
          id: attachment.id,
          file_name: attachment.fileName,
          mime_type: attachment.mimeType,
          size: attachment.size,
        })),
      created_at: issue.createdAt.toISOString(),
    })),
  }
}

// A batch is one transaction and any failing statement rolls all of it
// back, while deletes and multi-row inserts cannot each hold a condition.
// So a batch that depends on what was read before it starts with this: it
// fails, on the NOT NULL of test_reports.engagement_id, exactly when
// `condition` does not hold, and writes nothing when it does. The caller
// tells it apart with isNotNullViolation(err, testReports.engagementId)
export function stopUnless(db: Db, condition: SQL) {
  return insertWhere(
    db,
    testReports,
    { engagementId: sql`null` },
    // Not drizzle's not(), which adds no parentheses around an or
    sql`not (${condition})`
  )
}
