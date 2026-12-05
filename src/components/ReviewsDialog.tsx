import { useRatings } from '@/api/ratings'
import { Avatar } from '@/components/Avatar'
import { CloseIcon } from '@/components/icons/CloseIcon'
import { StarIcon } from '@/components/icons/StarIcon'
import {
  Dialog,
  DialogBackdrop,
  DialogClose,
  DialogPopup,
  DialogPortal,
  DialogTitle,
} from '@/components/ui/dialog'
import { Spinner } from '@/components/ui/spinner'

// Mounted only while open, so the ratings are fetched only then.
// The design's 查看全部 link is left out: the API sends every rating at once
export function ReviewsDialog({
  userId,
  name,
  onClose,
}: {
  userId: string
  name: string
  onClose: () => void
}) {
  const { data, isError } = useRatings(userId)

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogPortal>
        <DialogBackdrop className="bg-ink/55 fixed inset-0" />
        <DialogPopup className="bg-surface shadow-overlay tablet:top-40 tablet:max-h-[calc(100dvh-12rem)] tablet:px-8 tablet:py-7 fixed inset-x-4 top-18 mx-auto flex max-h-[calc(100dvh-6rem)] max-w-150 flex-col gap-4 overflow-y-auto rounded-[12px] px-4 py-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex flex-col gap-0.5">
              <DialogTitle className="text-heading">{name} 的評論</DialogTitle>
              {data && (
                <p className="text-ink-muted inline-flex items-center gap-1.5">
                  {data.average_score === null ? (
                    '尚無評價'
                  ) : (
                    <>
                      <span className="text-star flex">
                        <StarIcon />
                      </span>
                      <b className="text-ink text-[18px]">
                        {data.average_score}
                      </b>
                      （{data.rating_count} 則評論）
                    </>
                  )}
                </p>
              )}
            </div>
            <DialogClose className="hover:bg-platform-soft inline-flex size-11 flex-none cursor-pointer items-center justify-center rounded-full transition duration-150 ease-out">
              <CloseIcon />
              <span className="sr-only">關閉</span>
            </DialogClose>
          </div>

          {!data &&
            (isError ? (
              <p className="text-ink-muted">
                評論載入失敗，請重新整理再試一次。
              </p>
            ) : (
              <div className="text-ink-subtle flex justify-center py-6">
                <Spinner />
              </div>
            ))}

          {data?.items.length === 0 && (
            <p className="text-ink-muted">還沒有公開的評論</p>
          )}

          {data && data.items.length > 0 && (
            <ul className="flex flex-col gap-3">
              {data.items.map((item) => (
                <li
                  key={item.id}
                  className="bg-page flex items-start gap-3 rounded-md p-4"
                >
                  <Avatar
                    shape={item.rater_avatar_shape}
                    role={item.rater_role}
                    size={40}
                  />
                  <div className="mt-1 flex min-w-0 flex-1 flex-col gap-2">
                    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                      <span className="flex gap-0.5">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <StarIcon
                            key={n}
                            className={
                              n <= item.score ? 'text-star' : 'text-line'
                            }
                          />
                        ))}
                        <span className="sr-only">{item.score} 顆星</span>
                      </span>
                      <span className="text-ink-subtle">
                        {new Date(item.published_at).toLocaleDateString(
                          'zh-TW',
                          {
                            timeZone: 'Asia/Taipei',
                            year: 'numeric',
                            month: '2-digit',
                            day: '2-digit',
                          }
                        )}
                      </span>
                    </div>
                    {item.comment && (
                      <p className="whitespace-pre-line wrap-anywhere">
                        {item.comment}
                      </p>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </DialogPopup>
      </DialogPortal>
    </Dialog>
  )
}
