import { Link } from 'react-router'

export function NotFoundPage() {
  return (
    <section className="tablet:px-6 tablet:pt-30 tablet:pb-40 flex flex-col items-center gap-4 px-4 pt-16 pb-20 text-center">
      <p className="font-num tablet:text-[200px] text-[120px] leading-none font-semibold tracking-[4px]">
        <span className="from-owner to-tester bg-linear-to-r bg-[length:100%_20px] bg-[position:0_92%] bg-no-repeat px-2">
          404
        </span>
      </p>
      <h1 className="text-title-page tablet:text-[40px] mt-2">
        找不到這個頁面
      </h1>
      <p className="text-ink-muted text-[18px]">
        網址可能有誤，或頁面已經移除。
      </p>
      <div className="tablet:max-w-110 tablet:flex-row mt-4 flex w-full flex-col gap-3">
        <Link to="/" className="btn btn-primary btn-ink flex-1">
          回首頁
        </Link>
        <Link to="/projects" className="btn btn-secondary btn-ink flex-1">
          看目前專案
        </Link>
      </div>
    </section>
  )
}
