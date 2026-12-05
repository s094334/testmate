import { CloseIcon } from '@/components/icons/CloseIcon'
import {
  Dialog,
  DialogBackdrop,
  DialogClose,
  DialogPopup,
  DialogPortal,
  DialogTitle,
} from '@/components/ui/dialog'
import { Spinner } from '@/components/ui/spinner'

// The design also offers ATM 轉帳; only 信用卡 is taken (2026-12-02), so
// 付款方式 shows it as text, not as a choice
export function PayDialog({
  open,
  onOpenChange,
  testerName,
  projectName,
  testPeriod,
  reward,
  busy,
  onPay,
  onSimulatePay,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  testerName: string
  projectName: string
  testPeriod: string
  reward: number
  busy?: boolean
  onPay: () => Promise<void>
  // Not in the design: a development tool, only on a local machine
  onSimulatePay?: () => Promise<void>
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogPortal>
        <DialogBackdrop className="bg-ink/55 fixed inset-0" />
        <DialogPopup className="bg-surface shadow-overlay tablet:top-40 tablet:max-h-[calc(100dvh-12rem)] tablet:px-8 tablet:py-7 fixed inset-x-4 top-18 mx-auto flex max-h-[calc(100dvh-6rem)] max-w-140 flex-col gap-5 overflow-y-auto rounded-[12px] px-4 py-5">
          <div className="flex items-center justify-between gap-3">
            <DialogTitle className="text-heading">付款</DialogTitle>
            <DialogClose className="hover:bg-platform-soft inline-flex size-11 flex-none cursor-pointer items-center justify-center rounded-full transition duration-150 ease-out">
              <CloseIcon />
              <span className="sr-only">關閉</span>
            </DialogClose>
          </div>

          <dl className="bg-page flex flex-col gap-2 rounded-md p-4">
            <div className="flex justify-between gap-4">
              <dt className="text-ink-subtle flex-none">測試人員</dt>
              <dd className="text-right font-bold">{testerName}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-ink-subtle flex-none">專案</dt>
              <dd className="text-right font-bold">{projectName}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-ink-subtle flex-none">測試期間</dt>
              <dd className="text-right font-bold">{testPeriod}</dd>
            </div>
            <div className="flex items-baseline justify-between gap-4 pt-2">
              <dt className="flex-none font-bold">報酬</dt>
              <dd className="font-num text-[28px] font-semibold">
                NT$ {reward.toLocaleString('zh-TW')}
              </dd>
            </div>
          </dl>

          <div className="flex flex-col gap-2">
            <h3 className="text-base">付款方式</h3>
            <p>信用卡</p>
          </div>

          <ul className="text-ink-muted flex list-disc flex-col gap-1 pl-5">
            <li>付款後由平台代管，驗收通過才撥款給測試人員。</li>
            <li>3 天內未付款，這筆媒合會自動取消。</li>
            <li>
              金流為測試環境，不會真的扣款，<b>請勿輸入真實卡號</b>。
            </li>
          </ul>

          <div data-role="owner" className="flex gap-3">
            <DialogClose className="btn btn-secondary flex-1 px-2">
              取消
            </DialogClose>
            <button
              type="button"
              onClick={onPay}
              disabled={busy}
              className="btn btn-primary flex-1 px-2"
            >
              {busy && <Spinner />}
              前往付款
            </button>
          </div>

          {onSimulatePay && (
            <button
              type="button"
              onClick={onSimulatePay}
              disabled={busy}
              className="text-ink-subtle min-h-11 cursor-pointer self-center underline disabled:cursor-default"
            >
              模擬付款（測試用，不經過藍新）
            </button>
          )}
        </DialogPopup>
      </DialogPortal>
    </Dialog>
  )
}
