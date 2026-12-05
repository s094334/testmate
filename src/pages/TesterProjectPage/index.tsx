import { useQueryClient } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import { Link, Navigate, useParams } from 'react-router'
import { ApiError } from '@/api/client'
import {
  useChooseDispute,
  useDispute,
  useEngagement,
  useStartTesting,
} from '@/api/engagements'
import { useProject } from '@/api/projects'
import { useSaveRating } from '@/api/ratings'
import type { Dispute, DisputeChoice, Engagement, Project } from '@/api/types'
import { ReviewsDialog } from '@/components/ReviewsDialog'
import { StatusTag } from '@/components/StatusTag'
import { ChevronDownIcon } from '@/components/icons/ChevronDownIcon'
import { StarIcon } from '@/components/icons/StarIcon'
import { WarningIcon } from '@/components/icons/WarningIcon'
import { toast } from '@/components/ui/toast'
import {
  isMockJoinedProject,
  joinedProjectDetails,
  joinedProjects,
} from '@/data/tester'
import type { JoinedProject, JoinedProjectDetail } from '@/types/project'
import { DisputeDialog } from './DisputeDialog'
import { MobileActionBar } from './MobileActionBar'
import { PayoutDialog } from './PayoutDialog'
import { ProjectContent } from './ProjectContent'
import { RateDialog, type Rating } from './RateDialog'
import { ReceivedEnvDialog } from './ReceivedEnvDialog'
import { StatusBanner } from './StatusBanner'

// The mock projects, /tester/projects/:id
export function TesterProjectPage() {
  const { id = '' } = useParams()
  const project = joinedProjects.find((joined) => joined.id === id)
  const detail = joinedProjectDetails[id]

  if (!project || !detail) return <Navigate to="/tester" replace />

  return <ProjectPage project={project} detail={detail} />
}

// A real engagement, /tester/engagements/:id. The project's public fields
// (簡介, 地點, 測試期間, the company's rating) come from GET /api/projects/{id}
export function TesterEngagementPage() {
  const { id = '' } = useParams()
  const engagementQuery = useEngagement(id)
  const engagement = engagementQuery.data
  const projectQuery = useProject(engagement?.project.id ?? '', !!engagement)
  const error = engagementQuery.error ?? projectQuery.error
  const queryClient = useQueryClient()
  const start = useStartTesting(id)
  const saveRating = useSaveRating(id)
  const { data: dispute } = useDispute(id, engagement?.status === 'DISPUTED')
  const chooseDispute = useChooseDispute(id)
  // isPending only shows on the next render, and a second press can come first
  const sending = useRef(false)

  if (!engagement || !projectQuery.data) {
    return (
      <div className="max-w-page tablet:px-6 desktop:pt-12 desktop:pb-16 mx-auto flex w-full flex-col gap-6 px-4 pt-6 pb-12">
        <Link
          to="/tester"
          className="link inline-flex min-h-11 items-center gap-1.5 self-start"
        >
          <ChevronDownIcon className="rotate-90" />
          上一頁
        </Link>

        <div className="bg-surface border-ink rounded-md border">
          <p className="text-ink-muted tablet:px-6 tablet:py-8 px-4 py-6">
            {!error
              ? '載入中…'
              : error instanceof ApiError &&
                  [400, 403, 404].includes(error.status)
                ? '找不到這個專案。'
                : '專案載入失敗，請重新整理再試一次。'}
          </p>
        </div>
      </div>
    )
  }

  return (
    <ProjectPage
      {...mockShapeOf(engagement, projectQuery.data, dispute)}
      waitingForEnvironment={!engagement.environment_provided_at}
      starting={start.isPending}
      onStart={async () => {
        if (sending.current) return
        sending.current = true
        try {
          await start.mutateAsync()
        } catch (error) {
          // A reply lost on the way may still have started it: the mutation
          // fails only after the refetch, which then shows TESTING
          if (
            queryClient.getQueryData<Engagement>(['engagements', id])
              ?.status !== 'FUNDED'
          ) {
            return
          }
          toast.add({
            title:
              error instanceof ApiError
                ? error.message
                : '無法連線，請稍後再試',
            timeout: 4000,
          })
        } finally {
          sending.current = false
        }
      }}
      dispute={dispute}
      choosingDispute={chooseDispute.isPending}
      onChooseDispute={async (choice) => {
        if (sending.current) return
        sending.current = true
        try {
          await chooseDispute.mutateAsync(choice)
        } catch (error) {
          // As with 開始測試: the refetch may show it sent after all
          if (
            queryClient.getQueryData<Engagement>(['engagements', id])
              ?.status !== 'DISPUTED' ||
            queryClient.getQueryData<Dispute>(['engagements', id, 'dispute'])
              ?.my_choice
          ) {
            return
          }
          toast.add({
            title:
              error instanceof ApiError
                ? error.message
                : '無法連線，請稍後再試',
            timeout: 4000,
          })
        } finally {
          sending.current = false
        }
      }}
      savedRating={
        engagement.my_rating && engagement.rating_due_at
          ? {
              stars: engagement.my_rating.score,
              comment: engagement.my_rating.comment,
              editableUntil: engagement.rating_due_at,
            }
          : null
      }
      savingRating={saveRating.isPending}
      onRate={async (rating) => {
        if (sending.current) return
        sending.current = true
        try {
          await saveRating.mutateAsync({
            ratingId: engagement.my_rating?.id,
            score: rating.stars,
            comment: rating.comment,
          })
        } catch (error) {
          // As with 開始測試: the refetch may show it saved after all. The
          // API trims the comment
          const saved = queryClient.getQueryData<Engagement>([
            'engagements',
            id,
          ])?.my_rating
          if (
            saved?.score === rating.stars &&
            saved.comment === rating.comment.trim()
          ) {
            return
          }
          toast.add({
            title:
              error instanceof ApiError
                ? error.message
                : '無法連線，請稍後再試',
            timeout: 4000,
          })
        } finally {
          sending.current = false
        }
      }}
    />
  )
}

// The engagement in the shape the mock projects have, so both use one page
function mockShapeOf(
  engagement: Engagement,
  project: Project,
  dispute: Dispute | undefined
) {
  return {
    project: {
      id: engagement.id,
      name: engagement.project.name,
      owner: engagement.owner.company_name,
      // Only the home page list reads these two
      due: '',
      needsAction: false,
      // Same wording as 設備 on the project detail
      devices:
        engagement.project.devices.length === 0
          ? ['不限裝置']
          : engagement.project.devices.map(
              (device) =>
                [
                  device.device_tag?.name,
                  device.brand,
                  device.model,
                  device.custom_name,
                ]
                  .filter(Boolean)
                  .join('、') +
                (device.min_os_version ? `、${device.min_os_version} 以上` : '')
            ),
      status: engagement.status,
    },
    detail: {
      rating: project.company.average_score,
      reviews: project.company.rating_count,
      ownerId: project.owner_id,
      intro: project.summary,
      requirements: project.special_requirements?.trim()
        ? [project.special_requirements]
        : [],
      place:
        project.test_mode === 'remote' ? '遠端' : (project.test_city ?? ''),
      startDate: project.start_date.replaceAll('-', '/'),
      endDate: project.end_date.replaceAll('-', '/'),
      pay: `NT$ ${engagement.project.reward.toLocaleString('zh-TW')}`,
      ndaDeadline: engagement.nda_due_at,
      payDeadline: engagement.payment_due_at ?? undefined,
      // Only once the payment is in escrow
      ownerName: engagement.disclosed?.owner_contact.real_name,
      ownerEmail: engagement.disclosed?.owner_contact.email,
      howToTest: engagement.disclosed?.how_to_test,
      successCriteria: engagement.disclosed?.success_criteria,
      submitDeadline: engagement.report_due_at ?? undefined,
      rateDeadline: engagement.rating_due_at ?? undefined,
      disputeDeadline: dispute?.dispute_due_at,
      settlement:
        engagement.settlement?.type === 'full_payout'
          ? {
              platformFee: engagement.settlement.platform_fee,
              payout: engagement.settlement.payout,
              settledAt: engagement.settlement.settled_at,
            }
          : undefined,
      payeeName: engagement.disclosed?.tester_contact.real_name,
    },
  }
}

function ProjectPage({
  project,
  detail,
  waitingForEnvironment = false,
  starting = false,
  onStart,
  dispute,
  choosingDispute = false,
  onChooseDispute,
  savedRating,
  savingRating = false,
  onRate,
}: {
  project: JoinedProject
  detail: JoinedProjectDetail
  // A real engagement only. The mock projects have no environment_provided_at,
  // so they show 開始測試 as soon as they are FUNDED, and it only closes the
  // dialog; their 評價 only changes what is on screen
  waitingForEnvironment?: boolean
  starting?: boolean
  onStart?: () => Promise<void>
  // Their 爭議處理 only closes the dialog
  dispute?: Dispute
  choosingDispute?: boolean
  onChooseDispute?: (choice: DisputeChoice) => Promise<void>
  savedRating?: Rating | null
  savingRating?: boolean
  onRate?: (rating: Rating) => Promise<void>
}) {
  const [envDialogOpen, setEnvDialogOpen] = useState(false)
  const [disputeDialogOpen, setDisputeDialogOpen] = useState(false)
  const [rateDialogOpen, setRateDialogOpen] = useState(false)
  const [reviewsDialogOpen, setReviewsDialogOpen] = useState(false)
  const [payoutDialogOpen, setPayoutDialogOpen] = useState(false)
  const [ratingOnScreen, setRatingOnScreen] = useState<Rating | null>(null)
  const rating = savedRating ?? ratingOnScreen
  const [now] = useState(() => Date.now())

  const overdue =
    project.status === 'TESTING' &&
    !!detail.submitDeadline &&
    new Date(detail.submitDeadline).getTime() < now
  // A real engagement only: past nda_due_at it stays PENDING_NDA until the
  // deadline job that cancels it exists, and signing answers 409
  const ndaExpired =
    project.status === 'PENDING_NDA' &&
    !isMockJoinedProject(project.id) &&
    !!detail.ndaDeadline &&
    new Date(detail.ndaDeadline).getTime() <= now
  const rateExpired =
    !!detail.rateDeadline && new Date(detail.rateDeadline).getTime() <= now

  return (
    <div className="max-w-page tablet:px-6 desktop:pt-12 desktop:pb-16 mx-auto flex w-full flex-col gap-6 px-4 pt-6 pb-12">
      <Link
        to="/tester"
        className="link tablet:inline-flex hidden min-h-11 items-center gap-1.5 self-start"
      >
        <ChevronDownIcon className="rotate-90" />
        上一頁
      </Link>

      <div className="flex flex-col items-start gap-3">
        {overdue ? (
          <span className="bg-status-dispute-bg text-status-dispute-text inline-flex items-center gap-1.5 rounded-[4px] px-3 py-0.5 font-bold whitespace-nowrap">
            <WarningIcon />
            報告逾期
          </span>
        ) : (
          <StatusTag status={project.status} />
        )}
        <h1 className="text-subtitle">{project.name}</h1>
        <p className="text-ink-subtle flex flex-wrap items-center gap-1.5">
          {project.owner}、
          {detail.rating === null ? (
            '尚無評價'
          ) : (
            <>
              <span className="text-star flex">
                <StarIcon />
              </span>
              <b className="text-ink">{detail.rating}</b>
              <button
                type="button"
                onClick={() => setReviewsDialogOpen(true)}
                className="min-h-8 cursor-pointer"
              >
                公司評價（{detail.reviews} 則）
              </button>
            </>
          )}
        </p>
      </div>

      <StatusBanner
        project={project}
        detail={detail}
        overdue={overdue}
        ndaExpired={ndaExpired}
        rateExpired={rateExpired}
        waitingForEnvironment={waitingForEnvironment}
        rating={rating}
        dispute={dispute}
        onOpenEnvDialog={() => setEnvDialogOpen(true)}
        onOpenDisputeDialog={() => setDisputeDialogOpen(true)}
        onOpenRateDialog={() => setRateDialogOpen(true)}
      />

      <ProjectContent
        project={project}
        detail={detail}
        onOpenPayoutDialog={() => setPayoutDialogOpen(true)}
      />

      <MobileActionBar
        project={project}
        detail={detail}
        overdue={overdue}
        ndaExpired={ndaExpired}
        rateExpired={rateExpired}
        waitingForEnvironment={waitingForEnvironment}
        rating={rating}
        onOpenEnvDialog={() => setEnvDialogOpen(true)}
        onOpenDisputeDialog={() => setDisputeDialogOpen(true)}
        onOpenRateDialog={() => setRateDialogOpen(true)}
      />

      {detail.ownerEmail && (
        <ReceivedEnvDialog
          open={envDialogOpen}
          onOpenChange={setEnvDialogOpen}
          ownerEmail={detail.ownerEmail}
          busy={starting}
          onStart={async () => {
            await onStart?.()
            setEnvDialogOpen(false)
          }}
        />
      )}
      {detail.ownerName && detail.ownerEmail && detail.disputeDeadline && (
        <DisputeDialog
          open={disputeDialogOpen}
          onOpenChange={setDisputeDialogOpen}
          ownerName={detail.ownerName}
          company={project.owner}
          ownerEmail={detail.ownerEmail}
          deadline={detail.disputeDeadline}
          dispute={dispute}
          busy={choosingDispute}
          onChoose={onChooseDispute}
        />
      )}
      {rateDialogOpen &&
        detail.ownerName &&
        detail.ownerEmail &&
        detail.rateDeadline && (
          <RateDialog
            onClose={() => setRateDialogOpen(false)}
            ownerName={detail.ownerName}
            company={project.owner}
            ownerEmail={detail.ownerEmail}
            rateDeadline={detail.rateDeadline}
            saved={rating}
            busy={savingRating}
            onSave={async (saved) => {
              if (onRate) await onRate(saved)
              else setRatingOnScreen(saved)
            }}
          />
        )}
      {detail.settlement && detail.payeeName && (
        <PayoutDialog
          open={payoutDialogOpen}
          onOpenChange={setPayoutDialogOpen}
          projectName={project.name}
          company={project.owner}
          payeeName={detail.payeeName}
          payoutAccount={detail.payoutAccount}
          settlement={detail.settlement}
        />
      )}
      {reviewsDialogOpen && detail.ownerId && (
        <ReviewsDialog
          userId={detail.ownerId}
          name={project.owner}
          onClose={() => setReviewsDialogOpen(false)}
        />
      )}
    </div>
  )
}
