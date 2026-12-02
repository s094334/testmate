import { eq } from 'drizzle-orm'
import { alias } from 'drizzle-orm/sqlite-core'
import { PLATFORM_FEE_RATE } from '../../shared/platform-fee'
import { createDb, type Db } from '../db'
import {
  companies,
  disputeChoices,
  engagements,
  projects,
  testerProfiles,
  users,
} from '../db/schema'
import { findLatestDispute } from '../engagements/lib/dispute'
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

// The same words as the 爭議處理 dialog
const choiceLabels = {
  continue: '繼續進行',
  complete: '已完成',
  terminate: '結束專案',
} as const satisfies Record<(typeof disputeChoices)[number], string>

const splitRule = `雙方選擇相同就照該結果處理；不同或期限內沒選，扣除平台抽成 ${PLATFORM_FEE_RATE * 100}% 後，剩下的報酬由雙方各拿一半，專案變成「已取消」。`

async function findOpenDispute(db: Db, engagementId: string) {
  const dispute = await findLatestDispute(db, engagementId)
  if (!dispute) throw new Error(`Dispute of ${engagementId} not found`)
  return dispute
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
        `招募截止日是 ${project.endDate.replaceAll('-', '/')}，請至專案頁查看申請者並選定人選。`,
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

// Only the tester: the owner is brought back to the payment result page,
// which says what to do next
export function notifyFunded(c: MailContext, engagementId: string) {
  later(c, 'funded', async (db, site) => {
    const { projectName, companyName, tester } = await findContacts(
      db,
      engagementId
    )

    await sendEmail(c.env, tester.email, {
      subject: `「${projectName}」的負責人已完成付款`,
      recipientName: tester.name,
      paragraphs: [
        `${companyName} 已經完成「${projectName}」的付款，報酬將由平台代管，待繳交測試報告且驗收通過後會撥款給你。`,
        `接下來 ${companyName} 會提供測試環境。`,
      ],
      action: {
        label: '查看專案',
        url: `${site}/tester/engagements/${engagementId}`,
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
        `${companyName} 已經提供「${projectName}」的測試環境，請查收。`,
        `請在 ${timeOf(engagement.startDueAt)} 前到專案頁按「開始測試」。`,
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
        `「${projectName}」的測試人員已經開始測試。`,
        `報告期限是 ${timeOf(engagement.reportDueAt)}。`,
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
        `請在 ${timeOf(engagement.reviewDueAt)} 前驗收；若逾期未驗收，則視為驗收通過。`,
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
    const { engagement, projectName, owner, tester } = await findContacts(
      db,
      engagementId
    )
    const rateBy = `請在 ${timeOf(engagement.ratingDueAt)} 前為這次合作評價，評價會在填寫期限後公開。`

    await sendEmail(c.env, tester.email, {
      subject: `「${projectName}」驗收通過`,
      recipientName: tester.name,
      paragraphs: [`測試報告驗收通過，專案已完成，感謝你的參與`, rateBy],
      action: {
        label: '前往評價',
        url: `${site}/tester/engagements/${engagementId}`,
      },
    })
    await sendEmail(c.env, owner.email, {
      subject: `「${projectName}」已驗收通過`,
      recipientName: owner.name,
      paragraphs: [
        `驗收通過後，此次合作結束，將會扣除平台費匯款給測試人員，感謝你的參與。`,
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

// The 3rd rejection; the owner, who sent it back, gets nothing
export function notifyDisputeStarted(
  c: MailContext,
  engagementId: string,
  reason: string
) {
  later(c, 'dispute started', async (db, site) => {
    const { projectName, companyName, tester } = await findContacts(
      db,
      engagementId
    )
    const dispute = await findOpenDispute(db, engagementId)

    await sendEmail(c.env, tester.email, {
      subject: `「${projectName}」進入爭議處理`,
      recipientName: tester.name,
      paragraphs: [
        `${companyName} 第 3 次退回了你的測試報告，這次合作進入爭議處理。`,
        `請和 ${companyName} 協商後，在 ${timeOf(dispute.disputeDueAt)} 前到專案頁選擇處理方式，送出後即不能再修改。${splitRule}`,
        '這次退回的原因如下：',
      ],
      quote: reason,
      action: {
        label: '選擇處理方式',
        url: `${site}/tester/engagements/${engagementId}`,
      },
    })
  })
}

// To the side that has not just chosen: either they still have to, or both
// have and the choices differ. The choice itself shows only once both chose
export function notifyDisputeChosen(
  c: MailContext,
  engagementId: string,
  recipientSide: Side
) {
  later(c, 'dispute chosen', async (db, site) => {
    const { engagement, projectName, owner, tester } = await findContacts(
      db,
      engagementId
    )
    const dispute = await findOpenDispute(db, engagementId)
    const recipient = recipientSide === 'owner' ? owner : tester
    const [mine, theirs] =
      recipientSide === 'owner'
        ? [dispute.ownerChoice, dispute.testerChoice]
        : [dispute.testerChoice, dispute.ownerChoice]
    const url =
      recipientSide === 'owner'
        ? `${site}/owner/projects/${engagement.projectId}`
        : `${site}/tester/engagements/${engagementId}`
    const due = timeOf(dispute.disputeDueAt)

    await sendEmail(
      c.env,
      recipient.email,
      mine && theirs
        ? {
            subject: `「${projectName}」雙方選擇的爭議處理方式不相同`,
            recipientName: recipient.name,
            paragraphs: [
              `你選擇「${choiceLabels[mine]}」，合作對象選擇「${choiceLabels[theirs]}」。`,
              `期限 ${due} 到時，扣除平台抽成 ${PLATFORM_FEE_RATE * 100}% 後，剩下的報酬由雙方各拿一半，專案變成「已取消」。`,
            ],
            action: { label: '查看專案', url },
          }
        : {
            subject: `「${projectName}」的合作對象已選擇爭議處理方式`,
            recipientName: recipient.name,
            paragraphs: [
              `「${projectName}」的合作對象已經送出爭議處理方式，雙方都選擇之後才看得到對方的選擇。`,
              `請在 ${due} 前到專案頁選擇，送出後不能更改。${splitRule}`,
            ],
            action: { label: '選擇處理方式', url },
          }
    )
  })
}

// Both sides chose the same, and the engagement has moved on
export function notifyDisputeResolved(
  c: MailContext,
  engagementId: string,
  choice: (typeof disputeChoices)[number]
) {
  later(c, 'dispute resolved', async (db, site) => {
    const { engagement, projectName, owner, tester } = await findContacts(
      db,
      engagementId
    )
    const subject = `「${projectName}」的爭議處理：雙方都選擇「${choiceLabels[choice]}」`
    const ownerUrl = `${site}/owner/projects/${engagement.projectId}`
    const testerUrl = `${site}/tester/engagements/${engagementId}`
    // Only complete sets rating_due_at
    const rateBy = () =>
      `請在 ${timeOf(engagement.ratingDueAt)} 前為這次合作評價，評價會在填寫期限後公開。`

    const [toTester, toOwner] = {
      continue: () => [
        {
          paragraphs: [
            '雙方都選擇「繼續進行」，測試報告回到草稿。',
            `請修正後在 ${timeOf(engagement.reportDueAt)} 前重新送出。`,
          ],
          action: { label: '修改報告', url: `${testerUrl}/report` },
        },
        {
          paragraphs: [
            `雙方都選擇「繼續進行」，測試人員會修正報告，在 ${timeOf(engagement.reportDueAt)} 前重新送出。`,
          ],
          action: { label: '查看進度', url: ownerUrl },
        },
      ],
      complete: () => [
        {
          paragraphs: [
            '雙方都選擇「已完成」，平台將扣除平台抽成後撥款給你。',
            rateBy(),
          ],
          action: { label: '前往評價', url: testerUrl },
        },
        {
          paragraphs: [
            '雙方都選擇「已完成」，代管的款項扣除平台抽成後撥款給測試人員。',
            rateBy(),
          ],
          action: { label: '前往評價', url: ownerUrl },
        },
      ],
      terminate: () => [
        {
          paragraphs: ['雙方都選擇「結束專案」，代管的款項全額退回給負責人。'],
          action: { label: '查看專案', url: testerUrl },
        },
        {
          paragraphs: ['雙方都選擇「結束專案」，代管的款項全額退回給你。'],
          action: { label: '查看專案', url: ownerUrl },
        },
      ],
    }[choice]()

    await sendEmail(c.env, tester.email, {
      subject,
      recipientName: tester.name,
      ...toTester,
    })
    await sendEmail(c.env, owner.email, {
      subject,
      recipientName: owner.name,
      ...toOwner,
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
