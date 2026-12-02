import { Link } from 'react-router'

export function NotFoundPage() {
  return (
    <section className="tablet:px-6 flex flex-1 flex-col items-center justify-center gap-4 px-4 py-16 text-center">
      <h1 className="font-num tablet:text-[60px] text-title-page leading-none font-semibold tracking-[4px]">
        <span className="from-owner to-tester bg-linear-to-r bg-[length:100%_20px] bg-[position:0_92%] bg-no-repeat px-2">
          找不到這個頁面
        </span>
      </h1>
      <p className="text-ink-muted text-[18px]">
        網址可能有誤，或頁面已經移除。
      </p>
      <div className="mt-4 flex w-full max-w-110 gap-3">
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
