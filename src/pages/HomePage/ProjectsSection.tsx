import { useState } from 'react'
import { Link } from 'react-router'
import { useProjects } from '@/api/projects'
import { HomeProjectsBackground } from '@/components/backgrounds/HomeProjectsBackground'
import { ArrowRightIcon } from '@/components/icons/ArrowRightIcon'
import { MinusCircleIcon } from '@/components/icons/MinusCircleIcon'

export function ProjectsSection() {
  const { data, isError } = useProjects({ q: '', device: '' })
  // Three of the first page's five, in an order drawn once on mount, so a
  // refetch does not shuffle the cards again
  const [order] = useState(() =>
    [0, 1, 2, 3, 4].sort(() => Math.random() - 0.5)
  )
  const items = data?.pages[0].items
  const projects =
    items &&
    order
      .map((i) => items[i])
      .filter((project) => project !== undefined)
      .slice(0, 3)

  return (
    <div className="bg-page relative overflow-hidden">
      <HomeProjectsBackground />
      <section className="max-w-page tablet:gap-8 tablet:px-6 tablet:py-16 relative mx-auto flex flex-col gap-6 py-12">
        <div className="tablet:px-0 flex items-end justify-between gap-4 px-4">
          <div className="flex flex-col gap-1">
            <h2>目前專案</h2>
          </div>
          <Link
            to="/projects"
            className="group/all border-ink bg-surface tablet:inline-flex min-h-14 hidden items-center gap-3 rounded-full border pr-3 pl-6 font-bold whitespace-nowrap"
          >
            看全部專案
            <span className="bg-flow-arrow text-ink animate-nudge inline-flex size-8 items-center justify-center rounded-full transition-[translate] duration-250 group-hover/all:translate-x-1.5 group-hover/all:animate-none">
              <ArrowRightIcon />
            </span>
          </Link>
        </div>
        {isError && (
          <p className="text-ink-muted tablet:px-0 px-4">
            專案載入失敗，請重新整理再試一次。
          </p>
        )}
        {projects?.length === 0 && (
          <p className="text-ink-muted tablet:px-0 px-4">
            目前沒有招募中的專案。
          </p>
        )}
        <div className="tablet:grid tablet:grid-cols-[repeat(auto-fit,minmax(300px,1fr))] tablet:gap-6 tablet:overflow-visible tablet:px-0 tablet:pb-0 flex scroll-px-4 snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 empty:hidden">
          {projects?.map((project, index) => (
            <article
              key={project.id}
              className="bg-surface border-ink tablet:flex-auto flex flex-[0_0_296px] snap-start flex-col gap-4 rounded-md border p-6"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-num text-ink-subtle font-semibold tracking-[1px]">
                  #{String(index + 1).padStart(2, '0')}
                </span>
                <span className="bg-platform-soft text-platform-strong inline-flex items-center gap-1 rounded-[4px] px-3 py-0.5 font-bold">
                  <MinusCircleIcon />
                  招募中
                </span>
              </div>
              <div className="flex flex-col gap-2">
                <h3
                  title={project.name}
                  className="text-subheading tablet:text-[26px] font-ellipsis truncate"
                >
                  {project.name}
                </h3>
                <span className="font-num inline-flex items-baseline gap-1.5 leading-none font-semibold">
                  <span className="tablet:text-[34px] text-[30px] text-ink-subtle">
                    NT$
                  </span>
                  <span className="tablet:text-[34px] text-[30px] text-ink-subtle">
                    {project.reward.toLocaleString('en-US')}
                  </span>
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <span className="bg-tag-industry-bg text-tag-industry-fg rounded-[4px] px-3 py-0.5 font-bold">
                  {project.industry.name}
                </span>
                {project.devices.length === 0 && (
                  <span className="bg-platform-soft text-ink-muted rounded-[4px] px-3 py-0.5 font-bold">
                    不限裝置
                  </span>
                )}
                {/* Same as on 搜尋專案: one tag per device type */}
                {[
                  ...new Set(
                    project.devices.map(
                      (device) => device.device_tag?.name ?? device.custom_name
                    )
                  ),
                ].map((name) => (
                  <span
                    key={name}
                    className="bg-platform-soft text-ink-muted rounded-[4px] px-3 py-0.5 font-bold"
                  >
                    {name}
                  </span>
                ))}
              </div>
              <div className="border-line mt-auto flex items-center justify-between gap-3 border-t pt-4">
                <span className="text-ink-subtle">
                  截止{' '}
                  <b className="font-num text-ink text-[18px] font-semibold">
                    {project.end_date.replaceAll('-', '/')}
                  </b>
                </span>
                <Link
                  to={`/projects?id=${project.id}`}
                  className="link underline-offset-5 group/case inline-flex min-h-11 items-center gap-2 font-bold whitespace-nowrap"
                >
                  查看案件
                  <span className="transition-transform duration-150 ease-out group-hover/case:translate-x-1">
                    <ArrowRightIcon />
                  </span>
                </Link>
              </div>
            </article>
          ))}
        </div>
        <div className="tablet:hidden flex px-4">
          <Link
            to="/projects"
            className="group/all border-ink bg-surface flex min-h-12 flex-1 items-center justify-center gap-3 rounded-full border pr-2 pl-4 font-bold whitespace-nowrap"
          >
            看全部專案
            <span className="bg-flow-arrow text-ink animate-nudge inline-flex size-8 items-center justify-center rounded-full transition-[translate] duration-250 group-hover/all:translate-x-1.5 group-hover/all:animate-none">
              <ArrowRightIcon />
            </span>
          </Link>
        </div>
      </section>
    </div>
  )
}
