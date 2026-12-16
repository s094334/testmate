import type { ReactNode } from 'react'
import { Link } from 'react-router'
import type { EngagementStatus } from '@/api/types'
import { Avatar } from '@/components/Avatar'
import { CheckIcon } from '@/components/icons/CheckIcon'
import { ChevronDownIcon } from '@/components/icons/ChevronDownIcon'
import { ClockIcon } from '@/components/icons/ClockIcon'
import { WarningIcon } from '@/components/icons/WarningIcon'
import type { ReportBug, ReportItem } from '@/types/report'
import { Countdown } from '@/pages/TesterProjectPage/Countdown'
import type { AvatarShape } from '../../../shared/avatar-shapes'
import { BugReports } from './BugReports'
import { TestResults } from './TestResults'

// children is what comes after the report: 驗收這份報告
export function ReportPage({
  projectId,
  projectName,
  tester,
  submittedAt,
  status,
  reviewDeadline,
  report,
  children,
}: {
  projectId: string
  projectName: string
  tester: { name: string; avatarShape: AvatarShape }
  submittedAt: string
  status: EngagementStatus
  reviewDeadline: string | null
  report: { env: string; items: ReportItem[]; bugs: ReportBug[] }
  children?: ReactNode
}) {
  return (
    <div className="max-w-page tablet:px-6 tablet:gap-6 desktop:pt-12 desktop:pb-16 mx-auto flex w-full flex-col gap-5 px-4 pt-6 pb-12">
      <Link
        to={`/owner/projects/${projectId}`}
        className="link inline-flex min-h-11 items-center gap-1.5 self-start"
      >
        <ChevronDownIcon className="rotate-90" />
        上一頁
      </Link>

      <div className="flex flex-col gap-3">
        <h1 className="text-[32px] leading-[1.3] font-bold">{projectName}</h1>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <span className="inline-flex items-center gap-2.5">
            <Avatar shape={tester.avatarShape} role="tester" size={40} />
            <b className="text-[18px]">{tester.name}</b>
          </span>
          <span className="text-ink-subtle">提交 {submittedAt}</span>
          {status === 'COMPLETED' ? (
            <span className="border-ink bg-surface text-ink inline-flex items-center gap-1.5 rounded-[4px] border px-3 py-0.5 font-bold whitespace-nowrap">
              <CheckIcon />
              已完成
            </span>
          ) : status === 'DISPUTED' ? (
            <span className="bg-status-dispute-bg text-status-dispute-text inline-flex items-center gap-1.5 rounded-[4px] px-3 py-0.5 font-bold whitespace-nowrap">
              <WarningIcon />
              爭議處理中
            </span>
          ) : (
            <span className="bg-status-pending-bg text-status-pending-text inline-flex items-center gap-1.5 rounded-[4px] px-3 py-0.5 font-bold whitespace-nowrap">
              <ClockIcon />
              待驗收
            </span>
          )}
        </div>
      </div>

      {reviewDeadline && (
        <div className="bg-status-pending-bg tablet:flex-row tablet:items-center tablet:justify-between flex flex-col gap-x-6 gap-y-2 rounded-md px-5 py-4">
          <div className="flex min-w-0 gap-2.5">
            <ClockIcon className="text-status-pending-text mt-[3px] size-5 flex-none" />
            <p className="flex flex-col">
              <b className="text-status-pending-text">請在期限前完成驗收</b>
              逾期未驗收視為通過，系統會自動撥款給{tester.name}
              ，專案變為「已完成」。
            </p>
          </div>
          <Countdown
            label="驗收期限"
            deadline={reviewDeadline}
            className="tablet:items-end tablet:pl-0 tablet:text-right flex flex-none flex-col pl-7.5"
          />
        </div>
      )}

      <section className="flex flex-col gap-3">
        <h2 className="text-subheading tablet:text-heading">測試環境</h2>
        <p className="bg-page border-line rounded-md border px-4 py-3.5">
          {report.env}
        </p>
      </section>

      <TestResults items={report.items} bugs={report.bugs} />

      <BugReports bugs={report.bugs} />

      {children}
    </div>
  )
}
