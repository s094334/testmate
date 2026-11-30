import { useRef } from 'react'
import { Link, Navigate, useParams } from 'react-router'
import { ApiError } from '@/api/client'
import {
  useApprove,
  useEngagement,
  useReject,
  useReport,
} from '@/api/engagements'
import { useProject } from '@/api/projects'
import { useSession } from '@/api/session'
import { ChevronDownIcon } from '@/components/icons/ChevronDownIcon'
import { toast } from '@/components/ui/toast'
import {
  isMockOwnerProject,
  ownerEngagementDetails,
  ownerProjects,
  ownerReports,
} from '@/data/owner'
import { contentOf } from '@/pages/TesterReportPage/codes'
import { Decision } from './Decision'
import { ReportPage } from './ReportPage'

export function OwnerReportPage() {
  const { id = '' } = useParams()

  return isMockOwnerProject(id) ? <MockReport id={id} /> : <ApiReport id={id} />
}

function MockReport({ id }: { id: string }) {
  const project = ownerProjects.find((owned) => owned.id === id)
  const details = ownerEngagementDetails[id]
  const report = ownerReports[id]

  if (!project || !details) return <Navigate to="/owner" replace />
  if (project.engagement?.status !== 'SUBMITTED' || !report) {
    return <Navigate to={`/owner/projects/${id}`} replace />
  }

  return (
    <ReportPage
      projectId={id}
      projectName={project.name}
      tester={{
        name: details.tester.fullName,
        avatarShape: details.tester.avatarShape,
      }}
      submittedAt={details.submittedAt ?? ''}
      reviewDeadline={details.reviewDeadline ?? null}
      report={report}
    >
      <Decision
        projectId={id}
        testerName={details.tester.fullName}
        amount={report.amount}
        thirdRejection={details.rejectionCount === 2}
      />
    </ReportPage>
  )
}

// A real engagement, at the same /owner/projects/:id/report: 查看報告 on
// 測試進度 links with the project id. The owner reads the latest submission
// (API.md 28); 通過 and 退回 send API.md 36 and 37
function ApiReport({ id }: { id: string }) {
  const projectQuery = useProject(id)
  const { data: user } = useSession()
  const engagementId = projectQuery.data?.engagement?.id ?? ''
  const engagementQuery = useEngagement(engagementId, !!engagementId)
  const reportQuery = useReport(engagementId, !!engagementId)
  const approve = useApprove(engagementId)
  const reject = useReject(engagementId)
  // isPending only shows on the next render, and a second press can come first
  const sending = useRef(false)
  const project = projectQuery.data
  const engagement = engagementQuery.data
  const report = reportQuery.data
  const error = projectQuery.error ?? engagementQuery.error ?? reportQuery.error

  // Whether it went through; a failure is shown here, and the engagement is
  // read again either way
  async function send(request: () => Promise<unknown>) {
    if (sending.current) return false
    sending.current = true
    try {
      await request()
      return true
    } catch (error) {
      toast.add({
        title:
          error instanceof ApiError ? error.message : '無法連線，請稍後再試',
        timeout: 4000,
      })
      return false
    } finally {
      sending.current = false
    }
  }

  // GET /api/projects/{id} is public, so another owner's project loads too
  if (project && project.owner_id !== user?.id) {
    return <Navigate to="/owner" replace />
  }
  if (project && !project.engagement) {
    return <Navigate to={`/owner/projects/${id}`} replace />
  }

  if (!project || !engagement || !report) {
    return (
      <div className="max-w-page tablet:px-6 tablet:gap-6 desktop:pt-12 desktop:pb-16 mx-auto flex w-full flex-col gap-5 px-4 pt-6 pb-12">
        <Link
          to={`/owner/projects/${id}`}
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

  // Not SUBMITTED (yet, or any more). Not after 通過 or 退回 from here
  // either: the page shows 已通過驗收 or 已退回報告 while the engagement
  // read again has moved on
  if (
    (engagement.status !== 'SUBMITTED' &&
      !approve.isPending &&
      !reject.isPending &&
      !approve.data &&
      !reject.data) ||
    !report.submitted_at
  ) {
    return <Navigate to={`/owner/projects/${id}`} replace />
  }

  // The same name as on 測試進度
  const testerName =
    engagement.disclosed?.tester_contact.real_name ??
    engagement.tester.nickname ??
    '未設定暱稱'

  return (
    <ReportPage
      projectId={id}
      projectName={project.name}
      tester={{ name: testerName, avatarShape: engagement.tester.avatar_shape }}
      submittedAt={new Date(report.submitted_at).toLocaleDateString('zh-TW', {
        timeZone: 'Asia/Taipei',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      })}
      reviewDeadline={engagement.review_due_at}
      report={contentOf(report)}
    >
      <Decision
        projectId={id}
        testerName={testerName}
        amount={`NT$ ${engagement.project.reward.toLocaleString('zh-TW')}`}
        // The 3rd rejection, which starts a dispute, is not open yet (API.md 37)
        thirdRejection={false}
        canReject={engagement.rejection_count < 2}
        busy={approve.isPending || reject.isPending}
        onPass={() => send(() => approve.mutateAsync())}
        onReject={(reason) => send(() => reject.mutateAsync(reason))}
      />
    </ReportPage>
  )
}
