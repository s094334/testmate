import { createRoute, z, type RouteHandler } from '@hono/zod-openapi'
import { and, eq, max } from 'drizzle-orm'
import { alias } from 'drizzle-orm/sqlite-core'
import { createDb } from '../db'
import {
  engagements,
  issueFrequencies,
  issueSeverities,
  issueTypes,
  languageIssueTypes,
  projects,
  reportSubmissions,
  testerProfiles,
  testReports,
} from '../db/schema'
import { testerNameOf } from '../engagements/lib/disclosure'
import { parseContent } from '../engagements/lib/report'
import { requireAuth, requireRole, type AuthEnv } from '../http/auth'
import { fail, ok } from '../http/response'

export const listIssuesRoute = createRoute({
  method: 'get',
  path: '/issues',
  middleware: [requireAuth, requireRole('owner')] as const,
  request: {
    query: z.object({
      project_id: z.uuid({ error: '請指定專案' }),
    }),
  },
  responses: {
    200: {
      description:
        '專案每筆合作最近一次送出的報告中的所有 bug，依回報時間新到舊；被退回、還沒重新送出時仍是上一次送出的內容',
      content: {
        'application/json': {
          schema: z.object({
            data: z.object({
              items: z.array(
                z.object({
                  id: z.uuid(),
                  engagement_id: z.uuid(),
                  no: z.int(),
                  type: z.enum(issueTypes),
                  severity: z.enum(issueSeverities),
                  frequency: z.enum(issueFrequencies),
                  title: z.string().nullable(),
                  // title, or screen_location for a localization issue with none
                  summary: z.string().nullable(),
                  language_issue_type: z.enum(languageIssueTypes).nullable(),
                  // The results that name this issue
                  results: z.array(
                    z.object({ id: z.uuid(), title: z.string().nullable() })
                  ),
                  reporter_name: z.string().nullable(),
                  attachment_count: z.int(),
                  created_at: z.iso.datetime(),
                })
              ),
            }),
            error: z.null(),
          }),
        },
      },
    },
    400: { description: 'VALIDATION_FAILED（沒有 project_id，或不是 UUID）' },
    401: { description: 'UNAUTHENTICATED（未登入或 session 過期）' },
    403: { description: 'FORBIDDEN（不是負責人，或不是自己的專案）' },
    404: { description: 'NOT_FOUND（專案不存在）' },
  },
})

const latest = alias(reportSubmissions, 'latest')

export const listIssues: RouteHandler<typeof listIssuesRoute, AuthEnv> = async (
  c
) => {
  const { project_id: projectId } = c.req.valid('query')
  const db = createDb(c.env)

  const [project] = await db
    .select({ ownerId: projects.ownerId })
    .from(projects)
    .where(eq(projects.id, projectId))
  if (!project) {
    return fail(c, 404, 'NOT_FOUND', '找不到這個專案')
  }
  if (project.ownerId !== c.get('user').id) {
    return fail(c, 403, 'FORBIDDEN', '沒有權限')
  }

  // A project can have several engagements; each one's latest submission
  const rows = await db
    .select({
      engagementId: engagements.id,
      status: engagements.status,
      tester: {
        realName: testerProfiles.realName,
        nickname: testerProfiles.nickname,
      },
      content: reportSubmissions.content,
    })
    .from(engagements)
    .innerJoin(testReports, eq(testReports.engagementId, engagements.id))
    .innerJoin(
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
    .innerJoin(testerProfiles, eq(testerProfiles.userId, engagements.testerId))
    .where(eq(engagements.projectId, projectId))

  const items = rows
    .flatMap((row) => {
      const content = parseContent(row.content)
      return content.issues.map((issue) => ({
        id: issue.id,
        engagement_id: row.engagementId,
        no: issue.no,
        type: issue.type,
        severity: issue.severity,
        frequency: issue.frequency,
        title: issue.title,
        summary: issue.title ?? issue.screen_location,
        language_issue_type: issue.language_issue_type,
        results: content.results
          .filter((result) => result.issue_nos.includes(issue.no))
          .map((result) => ({ id: result.id, title: result.title })),
        reporter_name: testerNameOf(row.status, row.tester),
        attachment_count: issue.attachments.length,
        created_at: issue.created_at,
      }))
    })
    .sort(
      (a, b) =>
        b.created_at.localeCompare(a.created_at) ||
        b.no - a.no ||
        a.engagement_id.localeCompare(b.engagement_id)
    )

  return ok(c, { items })
}
