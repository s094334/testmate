import { eq } from 'drizzle-orm'
import { alias } from 'drizzle-orm/sqlite-core'
import { createDb, type Db } from '../db'
import {
  companies,
  engagements,
  projects,
  testerProfiles,
  users,
} from '../db/schema'
import type { Side } from '../engagements/lib/parties'
import { sendEmail } from './mailer'

// Every notification email, one function each, called by the route once its
// change is saved. The wording of all of them is in this file

// The parts of a Hono Context the emails use
type MailContext = {
  env: Env
  req: { url: string }
  executionCtx: { waitUntil(promise: Promise<unknown>): void }
}

// After the response: the change the email tells about is already saved and
// the site shows it either way, so a failed email is logged, not returned.
// `site` is where the request came in, so links from the dev site stay there
function later(
  c: MailContext,
  notice: string,
  deliver: (db: Db, site: string) => Promise<void>
) {
  c.executionCtx.waitUntil(
    deliver(createDb(c.env), new URL(c.req.url).origin).catch((err) =>
      console.error(`Email "${notice}" failed`, err)
    )
  )
}

const taiwanTime = new Intl.DateTimeFormat('zh-TW', {
  timeZone: 'Asia/Taipei',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

// 2026/12/05 23:59, Taiwan time. Every deadline an email names is set by the
// change the email tells about, so a missing one is a bug
function timeOf(date: Date | null) {
  if (!date) throw new Error('The deadline for this email is not set')
  return taiwanTime.format(date)
}

const ownerUsers = alias(users, 'owner_users')
const testerUsers = alias(users, 'tester_users')

// Both sides of an engagement, read after the change, so the deadlines are
// the new ones. An owner always has a company before publishing, and a
// tester a profile before applying
async function findContacts(db: Db, engagementId: string) {
  const [row] = await db
    .select({
      engagement: engagements,
      projectName: projects.name,
      companyName: companies.name,
      owner: { email: ownerUsers.email, name: companies.realName },
      tester: { email: testerUsers.email, name: testerProfiles.realName },
    })
    .from(engagements)
    .innerJoin(projects, eq(projects.id, engagements.projectId))
    .innerJoin(ownerUsers, eq(ownerUsers.id, projects.ownerId))
    .innerJoin(companies, eq(companies.userId, projects.ownerId))
    .innerJoin(testerUsers, eq(testerUsers.id, engagements.testerId))
    .innerJoin(testerProfiles, eq(testerProfiles.userId, engagements.testerId))
    .where(eq(engagements.id, engagementId))

  if (!row) throw new Error(`Engagement ${engagementId} not found`)
  return row
}

export function notifyApplied(c: MailContext, projectId: string) {
  later(c, 'applied', async (db, site) => {
    const [project] = await db
      .select({
        name: projects.name,
        endDate: projects.endDate,
        ownerEmail: users.email,
        ownerName: companies.realName,
      })
      .from(projects)
      .innerJoin(users, eq(users.id, projects.ownerId))
      .innerJoin(companies, eq(companies.userId, projects.ownerId))
      .where(eq(projects.id, projectId))

    if (!project) throw new Error(`Project ${projectId} not found`)

    await sendEmail(c.env, project.ownerEmail, {
      subject: `「${project.name}」有新的申請`,
      recipientName: project.ownerName,
      paragraphs: [
        `有測試人員申請了「${project.name}」。`,
        `招募截止日是 ${project.endDate.replaceAll('-', '/')}，請在這天結束前到專案頁查看申請者並選定人選。`,
      ],
      action: {
        label: '查看申請者',
        url: `${site}/owner/projects/${projectId}`,
      },
    })
  })
}

export function notifySelected(c: MailContext, engagementId: string) {
  later(c, 'selected', async (db, site) => {
    const { engagement, projectName, companyName, tester } = await findContacts(
      db,
      engagementId
    )

    await sendEmail(c.env, tester.email, {
      subject: `你被選為「${projectName}」的測試人員`,
      recipientName: tester.name,
      paragraphs: [
        `${companyName} 選定你擔任「${projectName}」的測試人員。`,
        `請在 ${timeOf(engagement.ndaDueAt)} 前簽署保密協議，逾期合作會自動取消。`,
      ],
      action: {
        label: '簽署保密協議',
        url: `${site}/tester/engagements/${engagementId}/nda`,
      },
    })
  })
}

export function notifyNdaSigned(c: MailContext, engagementId: string) {
  later(c, 'NDA signed', async (db, site) => {
    const { engagement, projectName, owner } = await findContacts(
      db,
      engagementId
    )

    await sendEmail(c.env, owner.email, {
      subject: `「${projectName}」的測試人員已簽署保密協議`,
      recipientName: owner.name,
      paragraphs: [
        `「${projectName}」的測試人員已經簽署保密協議。`,
        `請在 ${timeOf(engagement.paymentDueAt)} 前完成付款，逾期合作會自動取消。`,
      ],
      action: {
        label: '前往付款',
        url: `${site}/owner/projects/${engagement.projectId}`,
      },
    })
  })
}

export function notifyEnvironmentProvided(
  c: MailContext,
  engagementId: string
) {
  later(c, 'environment provided', async (db, site) => {
    const { engagement, projectName, companyName, tester } = await findContacts(
      db,
      engagementId
    )

    await sendEmail(c.env, tester.email, {
      subject: `「${projectName}」的測試環境已提供`,
      recipientName: tester.name,
      paragraphs: [
        `${companyName} 已經提供「${projectName}」的測試環境，請查看對方寄給你的說明。`,
        `準備好之後，請在 ${timeOf(engagement.startDueAt)} 前到專案頁按「開始測試」。`,
      ],
      action: {
        label: '查看專案',
        url: `${site}/tester/engagements/${engagementId}`,
      },
    })
  })
}

export function notifyStarted(c: MailContext, engagementId: string) {
  later(c, 'started', async (db, site) => {
    const { engagement, projectName, owner } = await findContacts(
      db,
      engagementId
    )

    await sendEmail(c.env, owner.email, {
      subject: `「${projectName}」開始測試了`,
      recipientName: owner.name,
      paragraphs: [
        `「${projectName}」的測試人員已經開始測試，報告期限是 ${timeOf(engagement.reportDueAt)}。`,
      ],
      action: {
        label: '查看進度',
        url: `${site}/owner/projects/${engagement.projectId}`,
      },
    })
  })
}

export function notifyReportSubmitted(c: MailContext, engagementId: string) {
  later(c, 'report submitted', async (db, site) => {
    const { engagement, projectName, owner } = await findContacts(
      db,
      engagementId
    )

    await sendEmail(c.env, owner.email, {
      subject: `「${projectName}」的測試報告已送出`,
      recipientName: owner.name,
      paragraphs: [
        `「${projectName}」的測試人員已經送出測試報告。`,
        `請在 ${timeOf(engagement.reviewDueAt)} 前驗收；過了期限還沒驗收，會視為驗收通過。`,
      ],
      action: {
        label: '查看報告',
        url: `${site}/owner/projects/${engagement.projectId}/report`,
      },
    })
  })
}

export function notifyApproved(c: MailContext, engagementId: string) {
  later(c, 'approved', async (db, site) => {
    const { engagement, projectName, companyName, owner, tester } =
      await findContacts(db, engagementId)
    const rateBy = `請在 ${timeOf(engagement.ratingDueAt)} 前為這次合作評價，評價會在期限到了之後和對方的一起公開。`

    await sendEmail(c.env, tester.email, {
      subject: `「${projectName}」已驗收通過`,
      recipientName: tester.name,
      paragraphs: [
        `${companyName} 已經驗收通過你的測試報告，這次合作完成了。`,
        rateBy,
      ],
      action: {
        label: '前往評價',
        url: `${site}/tester/engagements/${engagementId}`,
      },
    })
    await sendEmail(c.env, owner.email, {
      subject: `「${projectName}」已驗收通過`,
      recipientName: owner.name,
      paragraphs: [
        `你已經驗收通過「${projectName}」的測試報告，這次合作完成了。`,
        rateBy,
      ],
      action: {
        label: '前往評價',
        url: `${site}/owner/projects/${engagement.projectId}`,
      },
    })
  })
}

export function notifyRejected(
  c: MailContext,
  engagementId: string,
  reason: string
) {
  later(c, 'rejected', async (db, site) => {
    const { engagement, projectName, companyName, tester } = await findContacts(
      db,
      engagementId
    )

    await sendEmail(c.env, tester.email, {
      subject: `「${projectName}」的測試報告被退回`,
      recipientName: tester.name,
      paragraphs: [
        `${companyName} 退回了你的測試報告，這是第 ${engagement.rejectionCount} 次退回。`,
        ...(engagement.rejectionCount >= 2
          ? ['再被退回一次，合作會進入爭議處理。']
          : []),
        `請修正後在 ${timeOf(engagement.reportDueAt)} 前重新送出。需要修正的地方如下：`,
      ],
      quote: reason,
      action: {
        label: '修改報告',
        url: `${site}/tester/engagements/${engagementId}/report`,
      },
    })
  })
}

export function notifyDeadlineExtended(
  c: MailContext,
  engagementId: string,
  message: string | undefined
) {
  later(c, 'deadline extended', async (db, site) => {
    const { engagement, projectName, companyName, tester } = await findContacts(
      db,
      engagementId
    )

    await sendEmail(c.env, tester.email, {
      subject: `「${projectName}」的報告期限已延長`,
      recipientName: tester.name,
      paragraphs: [
        `${companyName} 把「${projectName}」的報告期限延長到 ${timeOf(engagement.reportDueAt)}，請在這之前送出測試報告。`,
        ...(message ? [`${companyName} 的留言：`] : []),
      ],
      quote: message,
      action: {
        label: '填寫報告',
        url: `${site}/tester/engagements/${engagementId}/report`,
      },
    })
  })
}

export function notifyRefunded(c: MailContext, engagementId: string) {
  later(c, 'refunded', async (db, site) => {
    const { projectName, companyName, tester } = await findContacts(
      db,
      engagementId
    )

    await sendEmail(c.env, tester.email, {
      subject: `「${projectName}」的合作已結束`,
      recipientName: tester.name,
      paragraphs: [
        `「${projectName}」的測試報告過了期限還沒送出，${companyName} 選擇結束合作，代管的款項全額退回給負責人。`,
      ],
      action: {
        label: '查看專案',
        url: `${site}/tester/engagements/${engagementId}`,
      },
    })
  })
}

// `ratee` is the side that was rated, who gets the email
export function notifyRated(c: MailContext, engagementId: string, ratee: Side) {
  later(c, 'rated', async (db, site) => {
    const { engagement, projectName, owner, tester } = await findContacts(
      db,
      engagementId
    )
    const recipient = ratee === 'owner' ? owner : tester

    await sendEmail(c.env, recipient.email, {
      subject: `「${projectName}」的合作對象已經評價你`,
      recipientName: recipient.name,
      paragraphs: [
        `「${projectName}」的合作對象已經送出對你的評價。`,
        `評價會在 ${timeOf(engagement.ratingDueAt)} 一起公開；你還沒評價對方的話，請在這之前送出。`,
      ],
      action: {
        label: '前往評價',
        url:
          ratee === 'owner'
            ? `${site}/owner/projects/${engagement.projectId}`
            : `${site}/tester/engagements/${engagementId}`,
      },
    })
  })
}
