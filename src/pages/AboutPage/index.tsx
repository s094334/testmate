import { BackButton } from '@/components/BackButton'
import { AuthBackground } from '@/components/backgrounds/AuthBackground'
import { CodeIcon } from '@/components/icons/CodeIcon'
import { ExternalLinkIcon } from '@/components/icons/ExternalLinkIcon'
import { AuthorIllustration } from '@/components/illustrations/AuthorIllustration'
import { InfoNotice } from '@/pages/LegalPages/InfoNotice'

export function AboutPage() {
  return (
    <div className="tablet:gap-4 tablet:px-6 tablet:pt-8 tablet:pb-16 mx-auto flex w-full max-w-4xl flex-col gap-2 px-4 pt-4 pb-12">
      <AuthBackground />
      <BackButton />

      <article className="bg-surface border-ink tablet:p-12 flex flex-col gap-8 rounded-md border px-5 py-6">
        <div className="flex flex-col gap-3">
          <h1>關於測試咖</h1>
          <p className="text-ink-muted tablet:text-[20px] text-[18px] leading-[1.6]">
            測試咖 TestMate 是火箭隊 23 梯 JS 組的專題作品。
          </p>
        </div>

        <section className="border-line tablet:text-[18px] flex flex-col gap-3 border-t pt-8">
          <h2 className="tablet:text-[26px] flex items-baseline gap-3">
            <span className="font-num text-owner-strong font-semibold">01</span>
            測試咖
          </h2>
          <p>
            測試咖媒合「專案負責人」和「測試人員」。報酬由平台代管，驗收通過才撥款，降低風險。
          </p>
        </section>

        <section className="border-line flex flex-col gap-3 border-t pt-8">
          <h2 className="tablet:text-[26px] flex items-baseline gap-3">
            <span className="font-num text-tester-strong font-semibold">
              02
            </span>
            作者
          </h2>
          <div className="tablet:flex-row tablet:items-center tablet:gap-8 flex flex-col items-start gap-5">
            <AuthorIllustration className="tablet:size-42 size-32" />
            <div className="flex min-w-0 flex-col gap-4 self-stretch">
              <div className="flex flex-col gap-1">
                <b className="tablet:text-[24px] text-[20px] leading-[1.4]">
                  王心平 Chelsea
                </b>
                <p className="text-ink-muted tablet:text-[18px]">
                  興趣是打羽球、去日本，有 EMT1 證照，曾經當了五年的 QA。
                </p>
              </div>
              <a
                href="https://github.com/s094334"
                target="_blank"
                rel="noopener"
                className="btn btn-secondary btn-ink tablet:self-start tablet:text-[18px] gap-2.5"
              >
                <CodeIcon />
                GitHub 頁面
                <ExternalLinkIcon />
              </a>
            </div>
          </div>
        </section>

        <InfoNotice>
          本網站是火箭隊的專題作品，僅供學習與作品展示，非正式上線的商業服務。
        </InfoNotice>
      </article>
    </div>
  )
}
