import { z } from '@hono/zod-openapi'
import { and, eq, inArray, ne, type SQLWrapper } from 'drizzle-orm'
import type { SessionUser } from '../../auth/lib/session'
import type { Db } from '../../db'
import {
  applications,
  companies,
  engagements,
  minQaYearsOptions,
  projectDevices,
  projectTags,
  projectTestItems,
  projects,
  recruitmentStatuses,
  tagCategories,
  tags,
  testModes,
  testerProfiles,
} from '../../db/schema'
import { testerNameOf } from '../../engagements/lib/disclosure'
import { findScores } from '../../ratings/lib/rating'
import { taiwanToday } from './today'

const tag = z.object({
  id: z.uuid(),
  category: z.enum(tagCategories),
  name: z.string(),
})

// The project as the 發布專案 form describes it, not API.md `Project`.
// `industry` is one tag from the owner's company.
export const projectSchema = z.object({
  id: z.uuid(),
  owner_id: z.uuid(),
  name: z.string(),
  summary: z.string(),
  company: z.object({
    name: z.string(),
    average_score: z.number().nullable(),
    rating_count: z.int(),
  }),
  industry: tag,
  devices: z.array(
    z.object({
      id: z.uuid(),
      device_tag: tag.nullable(),
      brand: z.string().nullable(),
      model: z.string().nullable(),
      min_os_version: z.string().nullable(),
      custom_name: z.string().nullable(),
    })
  ),
  languages: z.array(
    z.object({ name: z.string(), native_required: z.boolean() })
  ),
  interests: z.array(tag),
  qa_experience_required: z.boolean(),
  min_qa_years: z.enum(minQaYearsOptions).nullable(),
  test_mode: z.enum(testModes),
  test_city: z.string().nullable(),
  start_date: z.iso.date(),
  end_date: z.iso.date(),
  report_days: z.int(),
  reward: z.int(),
  special_requirements: z.string().nullable(),
  recruitment_status: z.enum(recruitmentStatuses),
  created_at: z.iso.datetime(),
  viewer: z.object({ applied: z.boolean() }).nullable(),
  // The latest engagement that is not CANCELLED, only for the project's owner.
  // Also on GET /api/auth/projects
  engagement: z
    .object({
      id: z.uuid(),
      status: z.enum([
        'PENDING_NDA',
        'PENDING_PAYMENT',
        'FUNDED',
        'TESTING',
        'SUBMITTED',
        'DISPUTED',
        'COMPLETED',
        'REFUNDED',
      ]),
      // null: no nickname yet, before payment
      tester_name: z.string().nullable(),
      report_due_at: z.iso.datetime().nullable(),
    })
    .nullable(),
  confidential: z
    .object({
      how_to_test: z.string(),
      success_criteria: z.string(),
      confidential_details: z.string().nullable(),
      environment_info: z.string().nullable(),
      test_items: z.array(
        z.object({
          id: z.uuid(),
          title: z.string(),
          steps: z.string(),
          expected: z.string(),
        })
      ),
    })
    .nullable(),
})

// One row of GET /api/projects, also the `project` of an application
export const projectCardSchema = projectSchema.pick({
  id: true,
  name: true,
  summary: true,
  company: true,
  industry: true,
  interests: true,
  devices: true,
  end_date: true,
  reward: true,
  report_days: true,
  created_at: true,
})

// end_date is the last day to apply. The phase 9 job that sets closed past
// it does not exist yet, so the detail and the owner's own list work it out
// themselves, the same way GET /api/projects leaves those projects out
export function recruitmentStatusOf(project: {
  recruitmentStatus: (typeof recruitmentStatuses)[number]
  endDate: string
}) {
  return project.recruitmentStatus === 'recruiting' &&
    project.endDate < taiwanToday()
    ? 'closed'
    : project.recruitmentStatus
}

// Joined onto projects: the engagement that is not CANCELLED. The partial
// unique index engagements_one_active_per_project keeps it to one a project
export const activeEngagementOn = and(
  eq(engagements.projectId, projects.id),
  ne(engagements.status, 'CANCELLED')
)

// Selected next to activeEngagementOn, with testerProfiles joined on the
// engagement's tester; drizzle makes it null when there is no engagement
export const activeEngagementColumns = {
  id: engagements.id,
  status: engagements.status,
  realName: testerProfiles.realName,
  nickname: testerProfiles.nickname,
  reportDueAt: engagements.reportDueAt,
}

// projectSchema's engagement out of activeEngagementColumns. Every column is
// nullable after the left joins; a tester always has a profile
export function engagementSummaryOf(
  engagement: {
    id: string | null
    status: (typeof engagements.$inferSelect)['status'] | null
    realName: string | null
    nickname: string | null
    reportDueAt: Date | null
  } | null
) {
  if (!engagement?.id || !engagement.status) return null

  return {
    id: engagement.id,
    // activeEngagementOn leaves CANCELLED out
    status: engagement.status as Exclude<typeof engagement.status, 'CANCELLED'>,
    tester_name: testerNameOf(engagement.status, {
      realName: engagement.realName ?? '',
      nickname: engagement.nickname ?? '',
    }),
    report_due_at: engagement.reportDueAt,
  }
}

// `viewer` is who is reading: only the project's owner gets `confidential`
export async function findProject(
  db: Db,
  id: string,
  viewer: SessionUser | null
) {
  const [row] = await db
    .select({
      project: projects,
      companyName: companies.name,
      industry: { id: tags.id, category: tags.category, name: tags.name },
      engagement: activeEngagementColumns,
    })
    .from(projects)
    .innerJoin(companies, eq(companies.userId, projects.ownerId))
    .innerJoin(tags, eq(tags.id, companies.industryTagId))
    .leftJoin(engagements, activeEngagementOn)
    .leftJoin(testerProfiles, eq(testerProfiles.userId, engagements.testerId))
    .where(eq(projects.id, id))

  if (!row) return null

  const { project } = row

  const devices = await db
    .select({
      id: projectDevices.id,
      // A custom device has no tag; drizzle turns the all-null object into null
      device_tag: { id: tags.id, category: tags.category, name: tags.name },
      brand: projectDevices.brand,
      model: projectDevices.model,
      min_os_version: projectDevices.minOsVersion,
      custom_name: projectDevices.customName,
    })
    .from(projectDevices)
    .leftJoin(tags, eq(tags.id, projectDevices.deviceTagId))
    .where(eq(projectDevices.projectId, id))
    .orderBy(projectDevices.sortOrder)

  const interests = await db
    .select({ id: tags.id, category: tags.category, name: tags.name })
    .from(projectTags)
    .innerJoin(tags, eq(tags.id, projectTags.tagId))
    .where(and(eq(projectTags.projectId, id), eq(tags.category, 'interest')))
    .orderBy(tags.sortOrder)

  const scoreOf = await findScores(db, [project.ownerId])

  return {
    id: project.id,
    owner_id: project.ownerId,
    name: project.name,
    summary: project.summary,
    company: { name: row.companyName, ...scoreOf(project.ownerId) },
    industry: row.industry,
    devices,
    languages: project.languages,
    interests,
    qa_experience_required: project.qaExperienceRequired,
    min_qa_years: project.minQaYears,
    test_mode: project.testMode,
    test_city: project.testCity,
    start_date: project.startDate,
    end_date: project.endDate,
    report_days: project.reportDays,
    reward: project.reward,
    special_requirements: project.specialRequirements,
    recruitment_status: recruitmentStatusOf(project),
    created_at: project.createdAt,
    viewer:
      viewer?.role === 'tester'
        ? {
            applied:
              (await db.$count(
                applications,
                and(
                  eq(applications.projectId, id),
                  eq(applications.testerId, viewer.id)
                )
              )) > 0,
          }
        : null,
    engagement:
      viewer?.id === project.ownerId
        ? engagementSummaryOf(row.engagement)
        : null,
    confidential:
      viewer?.id === project.ownerId
        ? {
            how_to_test: project.howToTest,
            success_criteria: project.successCriteria,
            confidential_details: project.confidentialDetails,
            environment_info: project.environmentInfo,
            test_items: await db
              .select({
                id: projectTestItems.id,
                title: projectTestItems.title,
                steps: projectTestItems.steps,
                expected: projectTestItems.expected,
              })
              .from(projectTestItems)
              .where(eq(projectTestItems.projectId, id))
              .orderBy(projectTestItems.sortOrder),
          }
        : null,
  }
}

// projectCardSchema's fields out of a findProject result
export function projectCardOf(
  project: NonNullable<Awaited<ReturnType<typeof findProject>>>
) {
  return {
    id: project.id,
    name: project.name,
    summary: project.summary,
    company: project.company,
    industry: project.industry,
    interests: project.interests,
    devices: project.devices,
    end_date: project.end_date,
    reward: project.reward,
    report_days: project.report_days,
    created_at: project.created_at,
  }
}

// projectCardSchema's fields for many projects at once, looked up by id.
// projectIds is a subquery, not a list: D1 binds at most 100 parameters per
// query, and a tester's applications can go past that
export async function findProjectCards(db: Db, projectIds: SQLWrapper) {
  const rows = await db
    .select({
      project: projects,
      companyName: companies.name,
      industry: { id: tags.id, category: tags.category, name: tags.name },
    })
    .from(projects)
    .innerJoin(companies, eq(companies.userId, projects.ownerId))
    .innerJoin(tags, eq(tags.id, companies.industryTagId))
    .where(inArray(projects.id, projectIds))

  const devices = await db
    .select({
      projectId: projectDevices.projectId,
      id: projectDevices.id,
      // A custom device has no tag; drizzle turns the all-null object into null
      device_tag: { id: tags.id, category: tags.category, name: tags.name },
      brand: projectDevices.brand,
      model: projectDevices.model,
      min_os_version: projectDevices.minOsVersion,
      custom_name: projectDevices.customName,
    })
    .from(projectDevices)
    .leftJoin(tags, eq(tags.id, projectDevices.deviceTagId))
    .where(inArray(projectDevices.projectId, projectIds))
    .orderBy(projectDevices.sortOrder)

  const interests = await db
    .select({
      projectId: projectTags.projectId,
      tag: { id: tags.id, category: tags.category, name: tags.name },
    })
    .from(projectTags)
    .innerJoin(tags, eq(tags.id, projectTags.tagId))
    .where(
      and(
        inArray(projectTags.projectId, projectIds),
        eq(tags.category, 'interest')
      )
    )
    .orderBy(tags.sortOrder)

  const scoreOf = await findScores(
    db,
    db
      .select({ id: projects.ownerId })
      .from(projects)
      .where(inArray(projects.id, projectIds))
  )

  return (projectId: string) => {
    const row = rows.find((row) => row.project.id === projectId)
    if (!row) throw new Error(`Project ${projectId} was not looked up`)
    const { project } = row

    return {
      id: project.id,
      name: project.name,
      summary: project.summary,
      company: { name: row.companyName, ...scoreOf(project.ownerId) },
      industry: row.industry,
      interests: interests
        .filter((interest) => interest.projectId === project.id)
        .map((interest) => interest.tag),
      devices: devices
        .filter((device) => device.projectId === project.id)
        .map((device) => ({
          id: device.id,
          device_tag: device.device_tag,
          brand: device.brand,
          model: device.model,
          min_os_version: device.min_os_version,
          custom_name: device.custom_name,
        })),
      end_date: project.endDate,
      reward: project.reward,
      report_days: project.reportDays,
      created_at: project.createdAt,
    }
  }
}
