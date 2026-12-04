import { ArrowRightIcon } from '@/components/icons/ArrowRightIcon'
import { CheckIcon } from '@/components/icons/CheckIcon'

export function ChecklistSection() {
  return (
    <section className="border-line tablet:gap-6 tablet:text-[18px] flex flex-col gap-5 border-t pt-8">
      <h2 className="tablet:text-[26px] flex items-baseline gap-3">
        <span className="font-num text-owner-strong font-semibold">01</span>
        測試清單
      </h2>
      <p>
        當你不知道該測什麼也沒關係，測試人員會先幫專案負責人把「要測的項目」和「要注意的地方」寫成清單，雙方確認後再開始測試。
      </p>

      <ol className="tablet:flex-row tablet:items-center flex flex-col items-start gap-2 text-[16px] font-bold">
        <li className="bg-tester-soft flex items-center gap-2 rounded-md px-3.5 py-2">
          <span className="bg-tester size-2.5 flex-none rounded-full" />
          測試人員撰寫清單
        </li>
        <li className="text-platform tablet:ml-0 tablet:rotate-0 ml-3.5 flex rotate-90">
          <ArrowRightIcon />
        </li>
        <li className="bg-owner-soft flex items-center gap-2 rounded-md px-3.5 py-2">
          <span className="bg-owner size-2.5 flex-none rounded-full" />
          負責人確認
        </li>
        <li className="text-platform tablet:ml-0 tablet:rotate-0 ml-3.5 flex rotate-90">
          <ArrowRightIcon />
        </li>
        <li className="bg-platform-soft flex items-center gap-2 rounded-md px-3.5 py-2">
          <span className="bg-platform size-2.5 flex-none rounded-full" />
          鎖定後開始測試
        </li>
      </ol>

      <div className="tablet:grid-cols-2 grid items-start gap-6">
        <ul className="flex flex-col gap-3">
          <li className="flex items-start gap-2.5">
            <CheckIcon className="text-tester-strong mt-1.5 size-5 flex-none" />
            測試人員依產品和裝置，寫出要測的項目與要注意的地方
          </li>
          <li className="flex items-start gap-2.5">
            <CheckIcon className="text-tester-strong mt-1.5 size-5 flex-none" />
            負責人可以請他修改，確認後清單就鎖定，雙方對「要測什麼」有共識
          </li>
          <li className="flex items-start gap-2.5">
            <CheckIcon className="text-tester-strong mt-1.5 size-5 flex-none" />
            測試報告對照清單，驗收時更有依據
          </li>
          <li className="flex items-start gap-2.5">
            <CheckIcon className="text-tester-strong mt-1.5 size-5 flex-none" />
            負責人也可以自己寫好清單，再請測試人員補充
          </li>
        </ul>

        <figure className="border-line bg-surface tablet:p-6 flex flex-col gap-4 rounded-md border p-4 text-[16px] shadow-[0_2px_8px_rgb(30_30_28/6%)]">
          <div className="flex flex-col gap-0.5">
            <b className="tablet:text-[20px] text-[18px] leading-[1.4]">
              測試清單
            </b>
            <span className="text-ink-subtle">測試人員 撰寫 · 等你確認</span>
          </div>
          <div className="flex flex-col gap-2">
            <b>測試項目</b>
            <ul className="flex list-disc flex-col gap-1 pl-5">
              <li>用信用卡結帳，扣款金額和訂單一致</li>
              <li>輸入過期的優惠碼，會出現提示</li>
              <li>結帳時斷網，重新連線不會重複下單</li>
            </ul>
          </div>
          <div className="bg-page flex flex-col gap-1.5 rounded-md px-4 py-3">
            <b>要注意的地方</b>
            <ul className="flex list-disc flex-col gap-1 pl-5">
              <li>用負責人提供的測試卡號，不要用真實卡號</li>
              <li>每次測試前先清空購物車</li>
            </ul>
          </div>
          <div
            data-role="owner"
            className="flex flex-wrap justify-end gap-2 font-bold"
          >
            <span className="border-role text-role bg-surface inline-flex min-h-11 items-center rounded-full border px-4.5">
              退回修改
            </span>
            <span className="bg-role-button text-on-role inline-flex min-h-11 items-center rounded-full px-4.5">
              確認清單
            </span>
          </div>
        </figure>
      </div>
    </section>
  )
}
