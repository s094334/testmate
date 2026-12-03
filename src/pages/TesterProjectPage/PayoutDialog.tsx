import logo from '@/assets/logo.png'
import { CloseIcon } from '@/components/icons/CloseIcon'
import { ReceiptEdge } from '@/components/illustrations/ReceiptEdge'
import {
  Dialog,
  DialogBackdrop,
  DialogClose,
  DialogPopup,
  DialogPortal,
  DialogTitle,
} from '@/components/ui/dialog'
import { tester } from '@/data/tester'
import { PLATFORM_FEE_RATE } from '../../../shared/platform-fee'

export function PayoutDialog({
  open,
  onOpenChange,
  projectName,
  company,
  payeeName,
  settlement,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  projectName: string
  company: string
  payeeName: string
  settlement: { platformFee: number; payout: number; settledAt: string }
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogPortal>
        <DialogBackdrop className="bg-ink/55 fixed inset-0" />
        <DialogPopup
          data-role="tester"
          className="bg-page shadow-overlay tablet:top-25 tablet:max-h-[calc(100dvh-8rem)] tablet:px-8 tablet:py-7 fixed inset-x-4 top-18 mx-auto flex max-h-[calc(100dvh-6rem)] max-w-140 flex-col gap-5 overflow-y-auto rounded-[12px] px-4 py-5"
        >
          <div className="flex items-start justify-between gap-3">
            <DialogTitle className="text-heading">收益明細</DialogTitle>
            <DialogClose className="hover:bg-platform-soft inline-flex size-11 flex-none cursor-pointer items-center justify-center rounded-full transition duration-150 ease-out">
              <CloseIcon />
              <span className="sr-only">關閉</span>
            </DialogClose>
          </div>

          <div className="flex flex-col">
            <div className="bg-surface border-line border-t-role tablet:px-7 tablet:py-6 flex flex-col gap-4 rounded-t-md border border-t-4 border-b-0 px-4 py-5">
              <img
                src={logo}
                alt="TestMate 測試咖"
                className="mt-1 block h-6 w-auto self-start"
              />

              <div className="border-t-2 border-dashed border-[#c9c9c3]" />

              <dl className="flex flex-col gap-1.5">
                <div className="tablet:grid-cols-[104px_minmax(0,1fr)] grid grid-cols-[88px_minmax(0,1fr)] gap-3">
                  <dt className="text-ink-subtle">撥款時間</dt>
                  <dd className="wrap-anywhere">
                    {new Date(settlement.settledAt).toLocaleString('zh-TW', {
                      timeZone: 'Asia/Taipei',
                      year: 'numeric',
                      month: '2-digit',
                      day: '2-digit',
                      hour: '2-digit',
                      minute: '2-digit',
                      hourCycle: 'h23',
                    })}
                  </dd>
                </div>
                <div className="tablet:grid-cols-[104px_minmax(0,1fr)] grid grid-cols-[88px_minmax(0,1fr)] gap-3">
                  <dt className="text-ink-subtle">專案</dt>
                  <dd className="wrap-anywhere">{projectName}</dd>
                </div>
                <div className="tablet:grid-cols-[104px_minmax(0,1fr)] grid grid-cols-[88px_minmax(0,1fr)] gap-3">
                  <dt className="text-ink-subtle">專案負責人</dt>
                  <dd className="wrap-anywhere">{company}</dd>
                </div>
                <div className="tablet:grid-cols-[104px_minmax(0,1fr)] grid grid-cols-[88px_minmax(0,1fr)] gap-3">
                  <dt className="text-ink-subtle">收款人</dt>
                  <dd className="wrap-anywhere">{payeeName}</dd>
                </div>
                {/* 暫時: the payout account API is P1, so this is the mock
                    profile's account, as 請先設定收款帳戶 is */}
                {tester.payout && (
                  <div className="tablet:grid-cols-[104px_minmax(0,1fr)] grid grid-cols-[88px_minmax(0,1fr)] gap-3">
                    <dt className="text-ink-subtle">收款帳戶</dt>
                    <dd className="wrap-anywhere">
                      {tester.payout.bankCode} ****
                      {tester.payout.accountNumber.slice(-4)}
                    </dd>
                  </div>
                )}
              </dl>

              <div className="border-t-2 border-dashed border-[#c9c9c3]" />

              <dl className="flex flex-col gap-2">
                <div className="flex justify-between gap-3 text-[18px]">
                  <dt className="text-ink-muted">報酬</dt>
                  <dd className="whitespace-nowrap tabular-nums">
                    NT${' '}
                    {(
                      settlement.platformFee + settlement.payout
                    ).toLocaleString('zh-TW')}
                  </dd>
                </div>
                <div className="flex justify-between gap-3 text-[18px]">
                  <dt className="text-ink-muted">
                    平台費（{PLATFORM_FEE_RATE * 100}%）
                  </dt>
                  <dd className="text-ink-muted whitespace-nowrap tabular-nums">
                    − NT$ {settlement.platformFee.toLocaleString('zh-TW')}
                  </dd>
                </div>
              </dl>

              <div className="border-ink border-t-[3px] border-double" />

              <div className="relative flex flex-col gap-0.5 pt-1">
                <span className="font-bold">撥款金額</span>
                <b className="text-role text-[32px] leading-[1.3] whitespace-nowrap tabular-nums">
                  NT$ {settlement.payout.toLocaleString('zh-TW')}
                </b>
                <span className="border-role text-role bg-role-soft/60 absolute -top-2 right-0 inline-flex -rotate-8 rounded-[6px] border-2 px-3 py-0.5 text-[18px] font-bold tracking-[2px]">
                  已撥款
                </span>
              </div>
            </div>
            <ReceiptEdge />
          </div>
        </DialogPopup>
      </DialogPortal>
    </Dialog>
  )
}
