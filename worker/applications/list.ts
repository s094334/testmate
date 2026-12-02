import { createRoute, z, type RouteHandler } from '@hono/zod-openapi'
import { and, asc, desc, eq, inArray } from 'drizzle-orm'
import { createDb } from '../db'
import { applicationStatuses, applications } from '../db/schema'
import { requireAuth, type AuthEnv } from '../http/auth'
import { fail, ok } from '../http/response'
import {
  findProject,
  findProjectCards,
  projectCardOf,
} from '../projects/lib/project'
import { findTesterCards } from '../testers/lib/card'
import { applicationSchema } from './lib/application'

export const listApplicationsRoute = createRoute({
  method: 'get',
  path: '/applications',
  middleware: [requireAuth] as const,
  request: {
    query: z.object({
      project_id: z.uuid({ error: '專案 id 格式錯誤' }).optional(),
      // ?status=a arrives as a string, ?status=a&status=b as an array; both
      // become an array before validation, as in engagements/list.ts
      status: z.preprocess(
        (value) =>
          value === undefined ? undefined : [...new Set([value].flat())],
        z.array(z.enum(applicationStatuses, { error: '狀態不正確' })).optional()
      ),
    }),
  },
  responses: {
    200: {
      description:
        '負責人：這個專案的申請者，依申請時間舊到新，測試人員只有暱稱等公開資料。測試人員：自己的申請，依申請時間新到舊，tester 為 null',
      content: {
        'application/json': {
          schema: z.object({
            data: z.object({ items: z.array(applicationSchema) }),
            error: z.null(),
          }),
        },
      },
    },
    400: {
      description:
        'VALIDATION_FAILED（負責人沒有帶 project_id；project_id 不是 UUID；status 不正確）',
    },
    401: { description: 'UNAUTHENTICATED（未登入或 session 過期）' },
    403: {
      description: 'FORBIDDEN（負責人帶的專案不存在或不是自己的專案）',
    },
  },
})

export const listApplications: RouteHandler<
  typeof listApplicationsRoute,
  AuthEnv
> = async (c) => {
  const query = c.req.valid('query')
  const user = c.get('user')
  const db = createDb(c.env)

  if (user.role === 'tester') {
    const mine = and(
      eq(applications.testerId, user.id),
      query.project_id
        ? eq(applications.projectId, query.project_id)
        : undefined,
      query.status ? inArray(applications.status, query.status) : undefined
    )

    const rows = await db
      .select()
      .from(applications)
      .where(mine)
      .orderBy(desc(applications.createdAt), desc(applications.id))

    const cardOf = await findProjectCards(
      db,
      db.select({ id: applications.projectId }).from(applications).where(mine)
    )

    return ok(c, {
      items: rows.map((row) => ({
        id: row.id,
        project: cardOf(row.projectId),
        source: row.source,
        status: row.status,
        created_at: row.createdAt,
        tester: null,
      })),
    })
  }

  if (!query.project_id) {
    return fail(c, 400, 'VALIDATION_FAILED', '請帶上專案 id')
  }

  const project = await findProject(db, query.project_id, user)

  // API.md: an id in the query that does not exist counts as not yours
  if (!project || project.owner_id !== user.id) {
    return fail(c, 403, 'FORBIDDEN', '沒有權限')
  }

  const ofProject = and(
    eq(applications.projectId, query.project_id),
    query.status ? inArray(applications.status, query.status) : undefined
  )

  const rows = await db
    .select({
      id: applications.id,
      source: applications.source,
      status: applications.status,
      createdAt: applications.createdAt,
      testerId: applications.testerId,
    })
    .from(applications)
    .where(ofProject)
    .orderBy(asc(applications.createdAt), asc(applications.id))

  const testers = await findTesterCards(
    db,
    db.select({ id: applications.testerId }).from(applications).where(ofProject)
  )

  const card = projectCardOf(project)

  return ok(c, {
    items: rows.map((row) => ({
      id: row.id,
      project: card,
      source: row.source,
      status: row.status,
      created_at: row.createdAt,
      tester:
        testers.find((tester) => tester.tester_id === row.testerId) ?? null,
    })),
  })
}
