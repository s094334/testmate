import { Fragment } from 'react'
import { CheckIcon } from '@/components/icons/CheckIcon'
import { CrossIcon } from '@/components/icons/CrossIcon'
import type { ReportBug, ReportItem } from '@/types/report'

export function TestResults({
  items,
  bugs,
}: {
  items: ReportItem[]
  bugs: ReportBug[]
}) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-subheading tablet:text-heading flex flex-wrap items-baseline gap-x-2">
        測試結果
        <span className="text-ink-muted text-base font-normal">
          通過 {items.filter((item) => item.pass).length}／{items.length} 項
        </span>
      </h2>

      <div className="bg-surface border-ink overflow-hidden rounded-md border">
        <div className="border-ink desktop:grid hidden grid-cols-[48px_1fr_2fr_2fr_200px] gap-4 border-b px-6 py-3.5 font-bold">
          <span>#</span>
          <span>測試項目</span>
          <span>詳細步驟</span>
          <span>結果</span>
          <span>通過與否</span>
        </div>

        {items.map((item, index) => {
          // Link only if every part is the number of an existing bug (e.g. 01、03); else show the text as typed
          const typed = item.bugRef
            .trim()
            .replace(/[０-９]/g, (d) =>
              String.fromCharCode(d.charCodeAt(0) - 0xfee0)
            )
          const numbers = typed.match(/\d+/g)?.map(Number) ?? []
          const refs =
            /^[\d、,，\s]+$/.test(typed) &&
            numbers.every((n) => bugs.some((bug) => bug.no === n))
              ? [...new Set(numbers)].sort((a, b) => a - b)
              : []

          return (
            <div
              key={index}
              className={`border-line desktop:grid desktop:grid-cols-[48px_1fr_2fr_2fr_200px] desktop:items-start desktop:gap-4 desktop:px-6 desktop:py-3.5 flex flex-col gap-2 p-4 ${index > 0 ? 'border-t' : ''}`}
            >
              <div className="desktop:contents flex items-baseline gap-2.5">
                <span className="font-num text-ink-subtle text-[20px] font-semibold">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <b className="desktop:text-base desktop:pt-1 text-[18px] wrap-anywhere">
                  {item.title}
                </b>
              </div>
              <div className="desktop:pt-1 flex flex-col gap-0.5">
                <span className="text-ink-subtle desktop:sr-only">
                  詳細步驟
                </span>
                <span className="whitespace-pre-line wrap-anywhere">
                  {item.steps}
                </span>
              </div>
              <div className="desktop:pt-1 flex flex-col gap-0.5">
                <span className="text-ink-subtle desktop:sr-only">結果</span>
                <span className="whitespace-pre-line wrap-anywhere">
                  {item.result}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {item.pass && (
                  <span className="bg-tester-soft text-tester-text inline-flex items-center gap-1.5 rounded-[4px] px-3 py-0.5 font-bold whitespace-nowrap">
                    <CheckIcon />
                    通過
                  </span>
                )}
                {!item.pass && (
                  <span className="bg-status-dispute-bg text-status-dispute-text inline-flex items-center gap-1.5 rounded-[4px] px-3 py-0.5 font-bold whitespace-nowrap">
                    <CrossIcon />
                    不通過
                  </span>
                )}
                {!item.pass && refs.length > 0 && (
                  <span className="text-ink-muted font-bold">
                    {refs.map((n, k) => (
                      <Fragment key={n}>
                        {k > 0 && '、'}
                        <a
                          href={`#bug-${String(n).padStart(2, '0')}`}
                          className="link text-role"
                        >
                          BUG {String(n).padStart(2, '0')}
                        </a>
                      </Fragment>
                    ))}
                  </span>
                )}
                {!item.pass && refs.length === 0 && typed !== '' && (
                  <span className="text-ink-muted min-w-0 font-bold wrap-anywhere">
                    相關 bug：{item.bugRef.trim()}
                  </span>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}
