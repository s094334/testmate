import { Avatar } from '@/components/Avatar'

export function QuickTestSection() {
  return (
    <section className="border-line tablet:gap-6 tablet:text-[18px] flex flex-col gap-5 border-t pt-8">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h2 className="tablet:text-[26px] flex items-baseline gap-3">
          <span className="font-num font-semibold">03</span>
          快速測試
        </h2>
        <span className="border-ink bg-surface rounded-full border px-[11px] py-px text-[16px] font-bold whitespace-nowrap">
          新點子
        </span>
      </div>
      <p>
        產品明天就要上線、臨時需要人測？打開快速測試，就能看到現在在線上、可以馬上接案的測試人員，直接配對、當天開始。AI
        讓軟體越做越快，測試也跟得上。
      </p>

      <div className="tablet:grid-cols-2 grid gap-6 text-[16px]">
        <figure className="border-line bg-surface tablet:px-6 tablet:py-5 flex flex-col gap-3 rounded-md border p-4 shadow-[0_2px_8px_rgb(30_30_28/6%)]">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
            <b className="tablet:text-[20px] text-[18px] leading-[1.4]">
              現在在線上
            </b>
            <span className="text-ink-subtle flex items-center gap-1.5">
              <span className="bg-tester-strong size-2.5 rounded-full" />
              符合條件 3 位
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            <span className="border-owner-strong bg-owner-soft text-owner-strong rounded-full border px-3 py-0.5 font-bold">
              iPhone
            </span>
            <span className="border-owner-strong bg-owner-soft text-owner-strong rounded-full border px-3 py-0.5 font-bold">
              中文
            </span>
            <span className="bg-surface text-ink-muted rounded-full border border-[#c9c9c3] px-3 py-0.5">
              Android
            </span>
            <span className="bg-surface text-ink-muted rounded-full border border-[#c9c9c3] px-3 py-0.5">
              電腦
            </span>
          </div>
          <ul>
            <li className="border-line flex items-center gap-3 border-b py-3">
              <Avatar shape="burst" role="tester" size={40} />
              <span className="flex min-w-0 flex-auto flex-col leading-[1.45]">
                <b>布丁</b>
                <span className="text-ink-subtle">iPhone 15 · 中文</span>
              </span>
              <span className="border-ink bg-surface inline-flex min-h-11 flex-none items-center rounded-full border px-4 font-bold">
                邀請
              </span>
            </li>
            <li className="border-line flex items-center gap-3 border-b py-3">
              <Avatar shape="halves" role="tester" size={40} />
              <span className="flex min-w-0 flex-auto flex-col leading-[1.45]">
                <b>叮叮</b>
                <span className="text-ink-subtle">iPhone 13 · 中文、英文</span>
              </span>
              <span className="border-ink bg-surface inline-flex min-h-11 flex-none items-center rounded-full border px-4 font-bold">
                邀請
              </span>
            </li>
            <li className="flex items-center gap-3 py-3">
              <Avatar shape="petals" role="tester" size={40} />
              <span className="flex min-w-0 flex-auto flex-col leading-[1.45]">
                <b>不不</b>
                <span className="text-ink-subtle">iPhone SE · 中文</span>
              </span>
              <span className="border-ink bg-surface inline-flex min-h-11 flex-none items-center rounded-full border px-4 font-bold">
                邀請
              </span>
            </li>
          </ul>
        </figure>

        <div className="bg-page tablet:px-6 tablet:py-5 flex flex-col gap-4 rounded-md p-4">
          <b className="tablet:text-[20px] text-[18px] leading-[1.4]">
            比一般專案流程快很多
          </b>
          <ol className="flex flex-auto flex-col justify-between gap-3.5 leading-normal">
            <li className="flex items-start gap-3.5">
              <span className="font-num bg-surface flex size-8 flex-none items-center justify-center rounded-md border border-[#c9c9c3] text-[20px] leading-none font-semibold">
                1
              </span>
              <span className="flex flex-col">
                <b>發布測試</b>
                <span className="text-ink-muted">填裝置、內容、期限、報酬</span>
              </span>
            </li>
            <li className="flex items-start gap-3.5">
              <span className="font-num bg-surface flex size-8 flex-none items-center justify-center rounded-md border border-[#c9c9c3] text-[20px] leading-none font-semibold">
                2
              </span>
              <span className="flex flex-col">
                <b>挑在線上的人</b>
                <span className="text-ink-muted">
                  直接邀請，或讓在線上的人搶先接案
                </span>
              </span>
            </li>
            <li className="flex items-start gap-3.5">
              <span className="font-num bg-surface flex size-8 flex-none items-center justify-center rounded-md border border-[#c9c9c3] text-[20px] leading-none font-semibold">
                3
              </span>
              <span className="flex flex-col">
                <b>簽約、付款後馬上開始</b>
                <span className="text-ink-muted">
                  簽保密協議、付款，即可開始
                </span>
              </span>
            </li>
            <li className="flex items-start gap-3.5">
              <span className="font-num bg-surface flex size-8 flex-none items-center justify-center rounded-md border border-[#c9c9c3] text-[20px] leading-none font-semibold">
                4
              </span>
              <span className="flex flex-col">
                <b>在時間內繳交報告</b>
                <span className="text-ink-muted">驗收通過就撥款</span>
              </span>
            </li>
          </ol>
        </div>
      </div>

      <ul className="flex flex-col gap-3">
        <li className="flex items-start gap-2.5">
          <span className="bg-ink mt-2.5 size-2 flex-none rounded-full" />
          測試人員自己開關「可以馬上接案」，關掉就不會出現在名單上
        </li>
        <li className="flex items-start gap-2.5">
          <span className="bg-ink mt-2.5 size-2 flex-none rounded-full" />
          名單依裝置和語言篩選，只顯示符合條件、現在在線上的人
        </li>
        <li className="flex items-start gap-2.5">
          <span className="bg-ink mt-2.5 size-2 flex-none rounded-full" />
          只顯示「在線上」，不公開最後上線時間
        </li>
        <li className="flex items-start gap-2.5">
          <span className="bg-ink mt-2.5 size-2 flex-none rounded-full" />
          可以加上急件加給，讓測試人員優先接你的案子
        </li>
      </ul>
    </section>
  )
}
