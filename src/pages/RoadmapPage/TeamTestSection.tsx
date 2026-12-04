import { Avatar } from '@/components/Avatar'

// The bug rows stack on mobile (number + severity, reporter, title) and become
// one grid row on desktop (number, title, severity, reporter): tablet:contents
// lifts the number and severity into the grid so order can move them apart.
export function TeamTestSection() {
  return (
    <section className="border-line tablet:gap-6 tablet:text-[18px] flex flex-col gap-5 border-t pt-8">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h2 className="tablet:text-[26px] flex items-baseline gap-3">
          <span className="font-num text-tester-strong font-semibold">02</span>
          合作測試
        </h2>
        <span className="border-ink bg-surface rounded-full border px-[11px] py-px text-[16px] font-bold whitespace-nowrap">
          新點子
        </span>
      </div>
      <p>
        專案負責人可以一次選定多位測試人員一起測。大家看得到其他人提出的
        bug，減少重複回報的問題，當 bug
        越重要、有效的回報越多，分到的報酬就越多。
      </p>

      <figure className="border-line bg-surface tablet:px-6 tablet:py-5 flex flex-col gap-1 rounded-md border p-4 text-[16px] shadow-[0_2px_8px_rgb(30_30_28/6%)]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <b className="tablet:text-[20px] text-[18px] leading-[1.4]">
            大家回報的 bug
          </b>
          <span className="text-ink-subtle flex items-center gap-2">
            <span className="flex gap-1">
              <Avatar shape="burst" role="tester" size={32} />
              <Avatar shape="halves" role="tester" size={32} />
              <Avatar shape="petals" role="tester" size={32} />
            </span>
            3 位測試人員
          </span>
        </div>

        <ul>
          <li className="border-line tablet:grid tablet:grid-cols-[76px_minmax(0,1fr)_64px_132px] tablet:items-center tablet:gap-4 flex flex-col gap-1.5 border-b py-3">
            <div className="tablet:contents flex items-center gap-2">
              <b className="font-num text-owner-strong text-[18px]">BUG 01</b>
              <span className="text-status-dispute-text tablet:order-3 inline-flex flex-none items-center justify-center rounded-[4px] bg-[#fbe9e7] px-2.5 leading-7 font-bold whitespace-nowrap">
                致命
              </span>
            </div>
            <span className="text-ink-subtle tablet:order-4 order-2 flex items-center gap-2 whitespace-nowrap">
              <Avatar shape="burst" role="tester" size={32} />
              布丁
            </span>
            <span className="tablet:order-2 order-3">結帳後重複扣款</span>
          </li>
          <li className="border-line tablet:grid tablet:grid-cols-[76px_minmax(0,1fr)_64px_132px] tablet:items-center tablet:gap-4 flex flex-col gap-1.5 border-b py-3">
            <div className="tablet:contents flex items-center gap-2">
              <b className="font-num text-owner-strong text-[18px]">BUG 02</b>
              <span className="bg-platform-soft text-ink-muted tablet:order-3 inline-flex flex-none items-center justify-center rounded-[4px] px-2.5 leading-7 font-bold whitespace-nowrap">
                一般
              </span>
            </div>
            <span className="text-ink-subtle tablet:order-4 order-2 flex items-center gap-2 whitespace-nowrap">
              <Avatar shape="halves" role="tester" size={32} />
              叮叮
            </span>
            <span className="tablet:order-2 order-3">優惠碼過期時沒有提示</span>
          </li>
          <li className="tablet:grid tablet:grid-cols-[76px_minmax(0,1fr)_64px_132px] tablet:items-center tablet:gap-4 flex flex-col gap-1.5 py-3">
            <div className="tablet:contents flex items-center gap-2">
              <b className="font-num text-owner-strong text-[18px]">BUG 03</b>
              <span className="bg-surface text-ink-muted tablet:order-3 inline-flex flex-none items-center justify-center rounded-[4px] border border-[#c9c9c3] px-2.5 leading-7 font-bold whitespace-nowrap">
                輕微
              </span>
            </div>
            <span className="text-ink-subtle tablet:order-4 order-2 flex items-center gap-2 whitespace-nowrap">
              <Avatar shape="petals" role="tester" size={32} />
              不不
            </span>
            <span className="tablet:order-2 order-3">訂單頁價格跑版</span>
          </li>
        </ul>

        <p className="bg-page text-ink-muted tablet:block hidden rounded-md px-3.5 py-2.5">
          叮叮 也回報了「重複扣款」，已合併到 BUG 01，點數算給最先回報的布丁。
        </p>
      </figure>

      <div className="tablet:grid-cols-2 grid items-center gap-6">
        <div className="border-line bg-surface tablet:px-6 tablet:py-5 flex flex-col gap-2 rounded-md border p-4 text-[16px]">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            <b className="tablet:text-[20px] text-[18px] leading-[1.4]">
              bug 越重要，點數越多
            </b>
            <span className="text-ink-subtle">點數為示意，比例未定</span>
          </div>
          <ul>
            <li className="border-line flex items-start gap-3 border-b py-2.5">
              <span className="text-status-dispute-text inline-flex flex-none items-center justify-center rounded-[4px] bg-[#fbe9e7] px-2.5 leading-7 font-bold whitespace-nowrap">
                致命
              </span>
              <span className="text-ink-muted flex-auto">
                無法繼續使用錢出錯
              </span>
              <b className="font-num flex-none text-[20px] leading-7">10 點</b>
            </li>
            <li className="border-line flex items-start gap-3 border-b py-2.5">
              <span className="bg-status-pending-bg text-status-pending-text inline-flex flex-none items-center justify-center rounded-[4px] px-2.5 leading-7 font-bold whitespace-nowrap">
                嚴重
              </span>
              <span className="text-ink-muted flex-auto">主要功能壞掉</span>
              <b className="font-num flex-none text-[20px] leading-7">5 點</b>
            </li>
            <li className="border-line flex items-start gap-3 border-b py-2.5">
              <span className="bg-platform-soft text-ink-muted inline-flex flex-none items-center justify-center rounded-[4px] px-2.5 leading-7 font-bold whitespace-nowrap">
                一般
              </span>
              <span className="text-ink-muted flex-auto">
                次要功能異常或顯示錯誤
              </span>
              <b className="font-num flex-none text-[20px] leading-7">2 點</b>
            </li>
            <li className="flex items-start gap-3 py-2.5">
              <span className="bg-surface text-ink-muted inline-flex flex-none items-center justify-center rounded-[4px] border border-[#c9c9c3] px-2.5 leading-7 font-bold whitespace-nowrap">
                輕微
              </span>
              <span className="text-ink-muted flex-auto">
                不影響使用的小瑕疵
              </span>
              <b className="font-num flex-none text-[20px] leading-7">1 點</b>
            </li>
          </ul>
        </div>

        <ul className="flex flex-col gap-3">
          <li className="flex items-start gap-2.5">
            <span className="bg-ink mt-2.5 size-2 flex-none rounded-full" />
            同一個問題只算最先回報的人，大家可以把時間花在還沒被找到的地方
          </li>
          <li className="flex items-start gap-2.5">
            <span className="bg-ink mt-2.5 size-2 flex-none rounded-full" />
            每個 bug 依嚴重度算點數，嚴重度由負責人在驗收時確認
          </li>
          <li className="flex items-start gap-2.5">
            <span className="bg-ink mt-2.5 size-2 flex-none rounded-full" />
            報酬總額一樣由平台代管，驗收後依每個人的點數比例撥款
          </li>
          <li className="flex items-start gap-2.5">
            <span className="bg-ink mt-2.5 size-2 flex-none rounded-full" />
            合作測試可以在發布專案時選擇
          </li>
        </ul>
      </div>
    </section>
  )
}
