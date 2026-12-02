import { createRoute, z, type RouteHandler } from '@hono/zod-openapi'
import { and, eq, exists, isNull } from 'drizzle-orm'
import { createDb } from '../db'
import { disputeChoices, disputes, testReports } from '../db/schema'
import { requireAuth, type AuthEnv } from '../http/auth'
import { fail, ok } from '../http/response'
import { notifyDisputeChosen, notifyDisputeResolved } from '../mail/notifier'
import { disputeOf, disputeSchema, findLatestDispute } from './lib/dispute'
import { transitions, transitionWrites, type Transition } from './lib/machine'
import { findParties, sideOf } from './lib/parties'

export const chooseDisputeRoute = createRoute({
  method: 'post',
  path: '/engagements/{id}/dispute/choices',
  middleware: [requireAuth] as const,
  request: {
    params: z.object({ id: z.uuid({ error: '合作 id 格式錯誤' }) }),
    body: {
      required: true,
      content: {
        'application/json': {
          schema: z.object(
            {
              choice: z.enum(disputeChoices, {
                error: '請選擇繼續進行、已完成或結束專案',
              }),
            },
            { error: '請求格式錯誤' }
          ),
        },
      },
    },
  },
  responses: {
    201: {
      description:
        '送出成功。雙方選擇相同時同時轉換：continue → TESTING（report_due_at 重算、報告回到草稿），complete → COMPLETED（撥款給測試人員並扣平台費，同驗收），terminate → REFUNDED（全額退給負責人，同退款）；不同時狀態不變',
      content: {
        'application/json': {
          schema: z.object({ data: disputeSchema, error: z.null() }),
        },
      },
    },
    400: {
      description:
        'VALIDATION_FAILED（id 不是 UUID；choice 不是 continue、complete、terminate）',
    },
    401: { description: 'UNAUTHENTICATED（未登入或 session 過期）' },
    403: {
      description:
        'FORBIDDEN（不是這筆合作的負責人或測試人員，或 Origin 不是本站）',
    },
    404: { description: 'NOT_FOUND（合作不存在）' },
    409: {
      description:
        'INVALID_STATE（狀態不是 DISPUTED）、ALREADY_CHOSEN（已經送出過）',
    },
  },
})

export const chooseDispute: RouteHandler<
  typeof chooseDisputeRoute,
  AuthEnv
> = async (c) => {
  const { id } = c.req.valid('param')
  const { choice } = c.req.valid('json')
  const db = createDb(c.env)

  const parties = await findParties(db, id)
  if (!parties) {
    return fail(c, 404, 'NOT_FOUND', '找不到這筆合作')
  }
  const side = sideOf(parties, c.get('user').id)
  if (!side) {
    return fail(c, 403, 'FORBIDDEN', '沒有權限')
  }

  const dispute = await findLatestDispute(db, id)
  if (
    parties.engagement.status !== 'DISPUTED' ||
    !dispute ||
    dispute.resolvedAt
  ) {
    return fail(c, 409, 'INVALID_STATE', '這筆合作目前不在爭議處理中')
  }
  if (
    (side === 'owner' ? dispute.ownerChoice : dispute.testerChoice) !== null
  ) {
    return fail(c, 409, 'ALREADY_CHOSEN', '已經送出過選擇，不能更改')
  }

  // TODO: refuse once dispute_due_at has passed (API.md 31). The deadline job
  // that splits the money then (phase 9) does not exist yet, so until it does
  // a passed deadline is not checked, or the engagement would stay DISPUTED

  const myChoice =
    side === 'owner' ? disputes.ownerChoice : disputes.testerChoice
  const now = new Date()
  const transition: Transition = {
    continue: transitions.disputeContinue,
    complete: transitions.disputeComplete,
    terminate: transitions.disputeTerminate,
  }[choice]

  // D1 has no lock, so the choice and the transition go in one batch: a
  // batch is one transaction and batches run one at a time, so when both
  // sides send at once, the later one sees the earlier one's choice
  const [chosen] = await db.batch([
    db
      .update(disputes)
      .set(
        side === 'owner' ? { ownerChoice: choice } : { testerChoice: choice }
      )
      .where(
        and(
          eq(disputes.id, dispute.id),
          isNull(myChoice),
          isNull(disputes.resolvedAt)
        )
      )
      // Both choices as this batch left them, the other side's included
      .returning({
        ownerChoice: disputes.ownerChoice,
        testerChoice: disputes.testerChoice,
      }),
    ...transitionWrites(
      db,
      {
        ...transition,
        // On top of the transition's own: complete and terminate settle
        alsoWrite: (args) => [
          db
            .update(disputes)
            .set({ resolvedAt: args.now, result: choice })
            .where(and(eq(disputes.id, dispute.id), args.happened)),
          ...(choice === 'continue'
            ? [
                db
                  .update(testReports)
                  .set({ status: 'draft', updatedAt: args.now })
                  .where(and(eq(testReports.engagementId, id), args.happened)),
              ]
            : []),
          ...(transition.alsoWrite?.(args) ?? []),
        ],
      },
      {
        parties,
        now,
        actor: side,
        eventId: crypto.randomUUID(),
        when: exists(
          db
            .select({ id: disputes.id })
            .from(disputes)
            .where(
              and(
                eq(disputes.id, dispute.id),
                eq(disputes.ownerChoice, choice),
                eq(disputes.testerChoice, choice),
                isNull(disputes.resolvedAt)
              )
            )
        ),
      }
    ),
  ])

  // Nothing was written: a second press got in first
  const [choices] = chosen
  if (!choices) {
    return fail(c, 409, 'ALREADY_CHOSEN', '已經送出過選擇，不能更改')
  }

  // Batches run one at a time, so only the later of the two sees both
  // choices here, and only one request emails the result
  if (choices.ownerChoice === choices.testerChoice) {
    notifyDisputeResolved(c, id, choice)
  } else {
    notifyDisputeChosen(c, id, side === 'owner' ? 'tester' : 'owner')
  }

  const latest = await findLatestDispute(db, id)
  if (!latest) throw new Error(`Dispute of ${id} disappeared`)
  return ok(c, disputeOf(latest, side), 201)
}
