import { Link } from 'react-router'
import { useMyApplications } from '@/api/applications'
import { Skeleton } from '@/components/ui/skeleton'

// No design for this tab. assumption: the rows of 參與的專案, with 等待中 or
// 未錄取 in place of the status, opening the project in 搜尋專案
export function AppliedProjects() {
  const { data, isPending } = useMyApplications()

  if (isPending) {
    return (
      <div>
        {Array.from({ length: 3 }).map((_, index) => (
          <div
            key={index}
            className="border-line desktop:px-6 desktop:py-[22px] flex flex-col gap-3 border-b p-4"
          >
            <Skeleton className="h-7 w-2/3 max-w-80" />
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-6 w-1/2 max-w-60" />
          </div>
        ))}
      </div>
    )
  }

  if (!data) {
    return (
      <p className="text-ink-muted desktop:px-6 desktop:py-[22px] p-4">
        專案載入失敗，請重新整理再試一次。
      </p>
    )
  }

  if (data.items.length === 0) {
    return (
      <p className="text-ink-muted desktop:px-6 desktop:py-[22px] p-4">
        還沒有申請的專案
      </p>
    )
  }

  return (
    <div>
      {data.items.map((application) => (
        <Link
          key={application.id}
          to={`/projects?id=${application.project.id}`}
          className="group/row border-line -outline-offset-2 desktop:gap-x-6 desktop:px-6 desktop:py-[22px] desktop:hover:bg-role-soft grid grid-cols-[1fr_auto] items-start gap-3 border-b p-4 transition-colors duration-150 ease-out"
        >
          <h3 className="desktop:text-[20px] min-w-0 text-[18px] leading-[1.4] font-bold">
            {application.project.name}
          </h3>

          <div className="desktop:row-span-3 desktop:self-center flex">
            {application.status === 'pending' ? (
              <span className="bg-status-pending-bg text-status-pending-text rounded-[4px] px-3 py-0.5 font-bold whitespace-nowrap">
                等待中
              </span>
            ) : (
              <span className="border-ink bg-surface text-ink rounded-[4px] border px-3 py-0.5 font-bold whitespace-nowrap">
                未錄取
              </span>
            )}
          </div>

          <p className="text-ink-muted desktop:col-span-1 col-span-2">
            {application.project.company.name}
          </p>
          <div className="desktop:col-span-1 col-span-2 flex flex-wrap items-center gap-x-4 gap-y-2">
            {application.project.devices.length === 0 && (
              <span className="bg-tester-soft text-tester-text desktop:group-hover/row:bg-surface rounded-[4px] px-3 font-bold transition-colors duration-150 ease-out">
                不限裝置
              </span>
            )}
            {[
              ...new Set(
                application.project.devices.map(
                  (device) => device.device_tag?.name ?? device.custom_name
                )
              ),
            ].map((name) => (
              <span
                key={name}
                className="bg-tester-soft text-tester-text desktop:group-hover/row:bg-surface rounded-[4px] px-3 font-bold transition-colors duration-150 ease-out"
              >
                {name}
              </span>
            ))}
            {/* end_date is the last day to apply, like 截止 on 受邀的專案 */}
            <span className="text-ink-subtle">
              截止 {application.project.end_date.replaceAll('-', '/')}
            </span>
          </div>
        </Link>
      ))}
    </div>
  )
}
