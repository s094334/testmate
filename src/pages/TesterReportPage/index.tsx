import { useRef, useState } from 'react'
import { Link, Navigate, useParams } from 'react-router'
import { ApiError } from '@/api/client'
import {
  useEngagement,
  useReport,
  useSaveReport,
  useSubmitReport,
  useUploadAttachment,
} from '@/api/engagements'
import { ChevronDownIcon } from '@/components/icons/ChevronDownIcon'
import { toast } from '@/components/ui/toast'
import {
  joinedProjectDetails,
  joinedProjects,
  reportDrafts,
} from '@/data/tester'
import { bodyOf, draftOf } from './codes'
import { ReportPage } from './ReportPage'

// The mock projects, /tester/projects/:id/report
export function TesterReportPage() {
  const { id = '' } = useParams()
  const project = joinedProjects.find((joined) => joined.id === id)
  const detail = joinedProjectDetails[id]
  const draft = reportDrafts[id]
  const [savedAt, setSavedAt] = useState(draft?.savedAt ?? '')
  const [now] = useState(() => Date.now())

  if (!project || !detail) return <Navigate to="/tester" replace />
  if (
    project.status !== 'TESTING' ||
    (detail.submitDeadline && new Date(detail.submitDeadline).getTime() < now)
  ) {
    return <Navigate to={`/tester/projects/${id}`} replace />
  }

  return (
    <ReportPage
      projectPath={`/tester/projects/${id}`}
      projectName={project.name}
      ownerName={project.owner}
      deadline={detail.submitDeadline ?? null}
      rejectionReason={null}
      draft={
        draft && {
          ...draft,
          nextBugNo: Math.max(0, ...draft.bugs.map((bug) => bug.no)) + 1,
        }
      }
      savedAt={savedAt}
      saving={false}
      onSave={() => {
        setSavedAt(savedTimeOf(new Date()))
      }}
      onSubmit={async () => true}
      upload={async (file) => ({ name: file.name })}
    />
  )
}

// 2026/11/21 17:20, Taiwan time. hourCycle rather than hour12: false, which
// some browsers show as 24:05 just after midnight
function savedTimeOf(date: Date) {
  return date.toLocaleString('zh-TW', {
    timeZone: 'Asia/Taipei',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  })
}

// A real engagement, /tester/engagements/:id/report. 繳交測試報告 saves the
// draft first, as API.md 35 sends the draft as last saved
export function TesterEngagementReportPage() {
  const { id = '' } = useParams()
  const engagementQuery = useEngagement(id)
  const reportQuery = useReport(id)
  const save = useSaveReport(id)
  const submit = useSubmitReport(id)
  const upload = useUploadAttachment(id)
  // isPending only shows on the next render, and a second press can come first
  const sending = useRef(false)
  const engagement = engagementQuery.data
  const report = reportQuery.data
  const error = engagementQuery.error ?? reportQuery.error

  if (!engagement || !report) {
    return (
      <div className="max-w-page tablet:px-6 tablet:gap-6 desktop:pt-12 desktop:pb-16 mx-auto flex w-full flex-col gap-5 px-4 pt-6 pb-12">
        <Link
          to={`/tester/engagements/${id}`}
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

  // Not TESTING (yet, or any more). Past report_due_at stays: API.md 29
  // still saves an overdue draft. Not after sending from here either: the
  // page shows 已繳交測試報告 while the engagement read again is SUBMITTED
  if (
    engagement.status !== 'TESTING' &&
    !save.isPending &&
    !submit.isPending &&
    !submit.data
  ) {
    return <Navigate to={`/tester/engagements/${id}`} replace />
  }

  return (
    <ReportPage
      projectPath={`/tester/engagements/${id}`}
      projectName={engagement.project.name}
      ownerName={engagement.owner.company_name}
      deadline={engagement.report_due_at}
      rejectionReason={
        report.status === 'draft'
          ? (report.rejections?.at(-1)?.reason ?? null)
          : null
      }
      draft={draftOf(report)}
      savedAt={report.saved_at ? savedTimeOf(new Date(report.saved_at)) : ''}
      saving={save.isPending || submit.isPending}
      onSave={async (env, items, bugs) => {
        if (sending.current) return
        sending.current = true
        try {
          await save.mutateAsync(bodyOf(env, items, bugs))
        } catch (error) {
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
      onSubmit={async (env, items, bugs) => {
        if (sending.current) return false
        sending.current = true
        try {
          await save.mutateAsync(bodyOf(env, items, bugs))
          await submit.mutateAsync()
          return true
        } catch (error) {
          // REPORT_INCOMPLETE lists everything still missing, each saying
          // where; the first 5 fit in a toast
          toast.add({
            title:
              error instanceof ApiError && error.code === 'REPORT_INCOMPLETE'
                ? `${error.message}：${error.details
                    .slice(0, 5)
                    .map((detail) => detail.message)
                    .join('、')}${error.details.length > 5 ? '…' : ''}`
                : error instanceof ApiError
                  ? error.message
                  : '無法連線，請稍後再試',
            timeout:
              error instanceof ApiError && error.code === 'REPORT_INCOMPLETE'
                ? 8000
                : 4000,
          })
          return false
        } finally {
          sending.current = false
        }
      }}
      upload={async (file) => {
        // Checked here too: past 100 MB the request never reaches the
        // Worker, and the reply would not say why
        const message = ![
          'image/png',
          'image/jpeg',
          'image/webp',
          'video/mp4',
          'video/webm',
          'video/quicktime',
        ].includes(file.type)
          ? '只能上傳圖片或影片'
          : file.size > 95 * 1024 * 1024
            ? '檔案不能超過 95 MB'
            : null
        if (message) {
          toast.add({ title: message, timeout: 4000 })
          return null
        }

        try {
          const attachment = await upload.mutateAsync(file)
          return { id: attachment.id, name: attachment.file_name }
        } catch (error) {
          toast.add({
            title:
              error instanceof ApiError
                ? error.message
                : '無法連線，請稍後再試',
            timeout: 4000,
          })
          return null
        }
      }}
    />
  )
}
