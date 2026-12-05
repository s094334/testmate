import { useState } from 'react'
import { flushSync } from 'react-dom'
import { Link } from 'react-router'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { CheckIcon } from '@/components/icons/CheckIcon'
import { ChevronDownIcon } from '@/components/icons/ChevronDownIcon'
import { Spinner } from '@/components/ui/spinner'
import { toast } from '@/components/ui/toast'
import type { ReportBug, ReportFile, ReportItem } from '@/types/report'
import { Countdown } from '@/pages/TesterProjectPage/Countdown'
import { BugReports } from './BugReports'
import { TestResults } from './TestResults'

export function ReportPage({
  projectPath,
  projectName,
  ownerName,
  deadline,
  rejectionReason,
  draft,
  savedAt,
  saving,
  onSave,
  onSubmit,
  upload,
}: {
  projectPath: string
  projectName: string
  ownerName: string
  deadline: string | null
  // The owner's latest reason after sending it back; null if never
  rejectionReason: string | null
  // Only read on the first render; undefined starts one empty row and one empty bug
  draft:
    | { env: string; items: ReportItem[]; bugs: ReportBug[]; nextBugNo: number }
    | undefined
  savedAt: string
  saving: boolean
  onSave: (env: string, items: ReportItem[], bugs: ReportBug[]) => void
  // false: it failed, and the caller has already said why
  onSubmit: (
    env: string,
    items: ReportItem[],
    bugs: ReportBug[]
  ) => Promise<boolean>
  // null: it failed, and the caller has already said why
  upload: (file: File) => Promise<ReportFile | null>
}) {
  const [env, setEnv] = useState(draft?.env ?? '')
  const [items, setItems] = useState<ReportItem[]>(
    () =>
      draft?.items ?? [
        {
          id: crypto.randomUUID(),
          title: '',
          steps: '',
          result: '',
          pass: null,
          bugRef: '',
        },
      ]
  )
  const [bugs, setBugs] = useState<ReportBug[]>(
    () =>
      draft?.bugs ?? [
        {
          id: crypto.randomUUID(),
          no: 1,
          type: 'Bug',
          title: '',
          env: '',
          steps: '',
          priority: '一般',
          frequency: '每次都會發生',
          location: '',
          original: '',
          languageIssue: '錯字',
          suggestion: '',
          files: [],
        },
      ]
  )
  const [nextBugNo, setNextBugNo] = useState(draft?.nextBugNo ?? 2)
  const [uploading, setUploading] = useState<
    { key: string; bugId: string; name: string }[]
  >([])
  const [tried, setTried] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [submitDialogOpen, setSubmitDialogOpen] = useState(false)

  const missing =
    !env.trim() ||
    items.some(
      (item) =>
        item.pass === null ||
        (item.pass === false && !item.bugRef.trim()) ||
        !item.title.trim() ||
        !item.steps.trim() ||
        !item.result.trim()
    ) ||
    bugs.some(
      (bug) =>
        bug.files.length === 0 ||
        (bug.type === '語言'
          ? !bug.location.trim() ||
            !bug.original.trim() ||
            !bug.suggestion.trim()
          : !bug.title.trim() || !bug.env.trim() || !bug.steps.trim())
    )

  function addBug() {
    setBugs([
      ...bugs,
      {
        id: crypto.randomUUID(),
        no: nextBugNo,
        type: 'Bug',
        title: '',
        env,
        steps: '',
        priority: '一般',
        frequency: '每次都會發生',
        location: '',
        original: '',
        languageIssue: '錯字',
        suggestion: '',
        files: [],
      },
    ])
    setNextBugNo(nextBugNo + 1)
  }

  // One at a time, in the order chosen. The bug may be deleted meanwhile,
  // so each file is added to whatever the bugs are by then
  async function addFiles(bugId: string, files: File[]) {
    const bug = bugs.find((other) => other.id === bugId)
    if (
      !bug ||
      bug.files.length +
        uploading.filter((other) => other.bugId === bugId).length +
        files.length >
        10
    ) {
      toast.add({ title: '每個 bug 最多 10 個附件', timeout: 4000 })
      return
    }

    const queued = files.map((file) => ({
      file,
      key: crypto.randomUUID(),
    }))
    setUploading((current) => [
      ...current,
      ...queued.map(({ file, key }) => ({ key, bugId, name: file.name })),
    ])
    for (const { file, key } of queued) {
      const uploaded = await upload(file)
      setUploading((current) => current.filter((other) => other.key !== key))
      if (uploaded) {
        setBugs((current) =>
          current.map((other) =>
            other.id === bugId
              ? { ...other, files: [...other.files, uploaded] }
              : other
          )
        )
      }
    }
  }

  function openSubmitDialog() {
    if (!missing) return setSubmitDialogOpen(true)

    // The red frames only show once tried is true, so it is rendered first.
    // Every field still missing, and nothing else on the page, has both
    // classes: a chosen 不通過 is red but not bg-surface. The first in the
    // page is the first from the top
    flushSync(() => setTried(true))
    const field = document.querySelector<HTMLElement>(
      '.bg-surface.border-status-dispute-text'
    )
    // A label (通過與否, 上傳) cannot take focus, and is only scrolled to
    field?.focus({ preventScroll: true })
    // center keeps it clear of the sticky header on any screen
    field?.scrollIntoView({
      block: 'center',
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 'auto'
        : 'smooth',
    })
  }

  return (
    <div className="max-w-page tablet:px-6 tablet:gap-6 desktop:pt-12 desktop:pb-16 mx-auto flex w-full flex-col gap-5 px-4 pt-6 pb-12">
      <Link
        to={projectPath}
        className="link inline-flex min-h-11 items-center gap-1.5 self-start"
      >
        <ChevronDownIcon className="rotate-90" />
        上一頁
      </Link>

      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h1 className="min-w-0 text-[32px] leading-[1.3] font-bold">
            提交測試報告
          </h1>
          {deadline && (
            <Countdown
              label="提交期限"
              deadline={deadline}
              className="tablet:items-end tablet:text-right flex flex-none flex-col"
            />
          )}
        </div>
        <p className="text-ink-muted">
          {projectName}、{ownerName}、依測試說明回報
        </p>
      </div>

      {!submitted && (
        <div className="tablet:gap-8 flex flex-col gap-6">
          {/* Written as on the owner's 已退回報告 */}
          {rejectionReason && (
            <div className="bg-page border-line flex w-full flex-col gap-1 rounded-md border px-4 py-3.5 text-left">
              <span className="text-ink-subtle">需要修正的地方</span>
              <p className="wrap-anywhere whitespace-pre-line">
                {rejectionReason}
              </p>
            </div>
          )}
          <section className="bg-surface border-ink tablet:px-8 tablet:py-6 flex flex-col gap-2 rounded-md border p-4">
            <label
              htmlFor="env"
              className="text-subheading tablet:text-heading"
            >
              測試環境
              <span className="text-status-dispute-text text-required ml-1.5">
                必填
              </span>
            </label>
            <p className="text-ink-subtle">
              依序填寫裝置、系統版本、App 版本，用「、」隔開
            </p>
            <input
              id="env"
              type="text"
              value={env}
              onChange={(event) => setEnv(event.target.value)}
              // Fills in each bug still without an environment, such as BUG 01
              // made before this was typed; one already filled stays as it is
              onBlur={() => {
                if (!env.trim()) return
                setBugs((current) =>
                  current.map((bug) => (bug.env.trim() ? bug : { ...bug, env }))
                )
              }}
              placeholder="例：iPhone 15、iOS 18.1、App 1.2.0"
              className={`bg-surface min-h-12 w-full rounded-md px-3 ${tried && !env.trim() ? 'border-status-dispute-text border-2' : 'border-line-input border'}`}
            />
          </section>

          <TestResults
            items={items}
            setItems={setItems}
            bugCount={bugs.length}
            tried={tried}
          />

          <BugReports
            bugs={bugs}
            setBugs={setBugs}
            addBug={addBug}
            tried={tried}
            uploading={uploading}
            addFiles={addFiles}
          />

          {tried && missing && (
            <p className="text-status-dispute-text">還有必填欄位尚未填寫</p>
          )}

          <div className="border-line tablet:justify-end flex flex-wrap items-center gap-4 border-t pt-4">
            {savedAt && (
              <span className="text-ink-muted tablet:basis-auto inline-flex basis-full items-center gap-1.5">
                <CheckIcon className="text-tester-strong size-4.5" />
                已儲存、{savedAt}
              </span>
            )}
            <button
              type="button"
              onClick={() => onSave(env, items, bugs)}
              disabled={saving || uploading.length > 0}
              className="btn btn-secondary tablet:min-w-40 tablet:flex-none min-w-30 flex-1 px-4"
            >
              {saving && <Spinner />}
              儲存
            </button>
            <button
              type="button"
              onClick={openSubmitDialog}
              disabled={saving || uploading.length > 0}
              className="btn btn-primary tablet:min-w-40 tablet:flex-none min-w-30 flex-1 px-4"
            >
              繳交測試報告
            </button>
          </div>

          {submitDialogOpen && (
            <ConfirmDialog
              title="確定要繳交測試報告嗎？"
              busy={saving}
              onClose={() => setSubmitDialogOpen(false)}
              onConfirm={async () => {
                const sent = await onSubmit(env, items, bugs)
                setSubmitDialogOpen(false)
                if (!sent) return
                setTried(false)
                setSubmitted(true)
                window.scrollTo({ top: 0 })
              }}
            >
              繳交後不能再修改；如果負責人退回報告，才能回來編輯。
            </ConfirmDialog>
          )}
        </div>
      )}

      {submitted && (
        <section className="bg-surface border-ink tablet:px-8 flex flex-col items-center gap-3 rounded-md border px-4 py-12 text-center">
          <span className="bg-tester border-ink flex size-14 items-center justify-center rounded-full border-2">
            <CheckIcon className="size-7" />
          </span>
          <h2 className="text-section-title">已繳交測試報告</h2>
          <p className="text-ink-muted">待負責人驗收報告。</p>
          <Link to={projectPath} className="btn btn-secondary mt-2">
            回到專案頁
          </Link>
        </section>
      )}
    </div>
  )
}
