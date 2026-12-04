import { Link, useLocation } from 'react-router'
import { HeaderShell } from './HeaderShell'

export function PublicHeader() {
  const { pathname } = useLocation()

  return (
    <HeaderShell>
      <div className="tablet:gap-6 flex items-center gap-0.5">
        <Link
          to="/about"
          className={`link tablet:px-0 inline-flex min-h-11 items-center px-1 whitespace-nowrap ${pathname === '/about' ? 'font-bold' : ''}`}
        >
          關於測試咖
        </Link>
        <Link
          to="/roadmap"
          className={`link tablet:px-0 inline-flex min-h-11 items-center px-1 whitespace-nowrap ${pathname === '/roadmap' ? 'font-bold' : ''}`}
        >
          未來規劃
        </Link>
        <Link
          to="/login"
          className="border-ink hover:bg-ink hover:text-surface tablet:px-4 inline-flex min-h-11 items-center rounded-md border px-2 font-bold whitespace-nowrap transition-colors duration-150 ease-out"
        >
          登入
        </Link>
      </div>
    </HeaderShell>
  )
}
