import { MailIcon } from '@/components/icons/MailIcon'
import {
  Dialog,
  DialogBackdrop,
  DialogClose,
  DialogDescription,
  DialogPopup,
  DialogPortal,
  DialogTitle,
} from '@/components/ui/dialog'
import { Spinner } from '@/components/ui/spinner'

export function ReceivedEnvDialog({
  open,
  onOpenChange,
  ownerEmail,
  busy,
  onStart,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  ownerEmail: string
  busy: boolean
  onStart: () => void
}) {
  // While busy it cannot be closed or sent again, as ConfirmDialog
  return (
    <Dialog open={open} onOpenChange={(next) => !busy && onOpenChange(next)}>
      <DialogPortal>
        <DialogBackdrop className="bg-ink/55 fixed inset-0" />
        <DialogPopup className="bg-surface shadow-overlay tablet:top-45 tablet:px-8 tablet:py-7 fixed inset-x-4 top-30 mx-auto flex max-w-130 flex-col gap-4 rounded-[12px] px-4 py-5">
          <div className="flex items-center gap-3">
            <span className="bg-status-pending-bg text-status-pending-text flex size-11 flex-none items-center justify-center rounded-full">
              <MailIcon />
            </span>
            <DialogTitle className="text-heading">
              確認已收到測試環境？
            </DialogTitle>
          </div>
          <DialogDescription className="text-ink-muted">
            負責人會用 Email
            寄送測試版下載方式、測試帳號等資料。還沒收到前請先不要點選開始測試，以免測到錯的版本。沒收到時，可以聯絡負責人：
            <b className="text-ink wrap-anywhere">{ownerEmail}</b>
          </DialogDescription>
          <div
            data-role="tester"
            className="tablet:flex-row tablet:justify-end flex flex-col-reverse gap-3"
          >
            <DialogClose disabled={busy} className="btn btn-secondary">
              還沒收到，再等等
            </DialogClose>
            <button
              type="button"
              onClick={onStart}
              disabled={busy}
              className="btn btn-primary"
            >
              {busy && <Spinner />}
              已收到，開始測試
            </button>
          </div>
        </DialogPopup>
      </DialogPortal>
    </Dialog>
  )
}
