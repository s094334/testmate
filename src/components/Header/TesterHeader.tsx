import { Link, useLocation } from 'react-router'
import { useLogout, useSession } from '@/api/session'
import logo from '@/assets/logo.png'
import { Avatar } from '@/components/Avatar'
import { ChevronDownIcon } from '@/components/icons/ChevronDownIcon'
import { LogoutIcon } from '@/components/icons/LogoutIcon'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

export function TesterHeader() {
  const { pathname } = useLocation()
  const { data: user } = useSession()
  const logout = useLogout()

  return (
    <header
      data-role="tester"
      className="bg-surface border-line sticky top-0 z-3 border-b"
    >
      <nav className="max-w-page tablet:gap-3 tablet:px-6 tablet:py-3 tablet:min-h-17 mx-auto flex min-h-15 items-center justify-between gap-2 py-2 pr-2 pl-4">
        <div className="flex min-w-0 items-center gap-8">
          <Link to="/" className="flex min-w-0 items-center">
            <img
              src={logo}
              alt="TestMate 測試咖"
              className="tablet:h-8 block h-6 w-auto"
            />
          </Link>

          <Link
            to="/tester"
            className={`tablet:block hidden py-2 ${pathname === '/tester' ? 'font-bold shadow-[inset_0_-2px_0_var(--color-role)]' : 'hover:shadow-[inset_0_-2px_0_var(--color-tester)]'}`}
          >
            專案列表
          </Link>
          <Link
            to="/tester/profile"
            className={`tablet:block hidden py-2 ${pathname === '/tester/profile' ? 'font-bold shadow-[inset_0_-2px_0_var(--color-role)]' : 'hover:shadow-[inset_0_-2px_0_var(--color-tester)]'}`}
          >
            我的檔案
          </Link>
          <Link
            to="/projects"
            className={`tablet:block hidden py-2 ${pathname === '/projects' ? 'font-bold shadow-[inset_0_-2px_0_var(--color-role)]' : 'hover:shadow-[inset_0_-2px_0_var(--color-tester)]'}`}
          >
            搜尋專案
          </Link>
        </div>

        <DropdownMenu>
          <DropdownMenuTrigger className="tablet:gap-3 tablet:pl-0 inline-flex min-h-12 flex-none items-center gap-2 rounded-md px-2">
            {user && (
              <Avatar shape={user.avatar_shape} role="tester" size={40} />
            )}
            <b>{user?.display_name}</b>
            <ChevronDownIcon />
          </DropdownMenuTrigger>

          {/* The menu renders outside the layout, so it needs its own data-role to get the green role color */}
          <DropdownMenuContent
            data-role="tester"
            align="end"
            className="bg-surface text-ink tablet:w-50 w-55 rounded-md px-0 py-2 shadow-[0_2px_8px_#0c0c0d1f,0_16px_32px_-4px_#0c0c0d2e] ring-0"
          >
            {/* Mobile: page links live in the menu */}
            <DropdownMenuItem
              render={<Link to="/tester" />}
              className="focus:bg-platform-soft tablet:hidden min-h-12 rounded-none px-4 text-base"
            >
              <span
                className={`py-2 ${pathname === '/tester' ? 'font-bold shadow-[inset_0_-2px_0_var(--color-role)]' : ''}`}
              >
                專案列表
              </span>
            </DropdownMenuItem>
            <DropdownMenuItem
              render={<Link to="/tester/profile" />}
              className="focus:bg-platform-soft tablet:hidden min-h-12 rounded-none px-4 text-base"
            >
              <span
                className={`py-2 ${pathname === '/tester/profile' ? 'font-bold shadow-[inset_0_-2px_0_var(--color-role)]' : ''}`}
              >
                我的檔案
              </span>
            </DropdownMenuItem>
            <DropdownMenuItem
              render={<Link to="/projects" />}
              className="focus:bg-platform-soft tablet:hidden min-h-12 rounded-none px-4 text-base"
            >
              <span
                className={`py-2 ${pathname === '/projects' ? 'font-bold shadow-[inset_0_-2px_0_var(--color-role)]' : ''}`}
              >
                搜尋專案
              </span>
            </DropdownMenuItem>
            <DropdownMenuItem
              render={<Link to="/about" />}
              className="focus:bg-platform-soft min-h-12 rounded-none px-4 text-base"
            >
              <span
                className={`py-2 ${pathname === '/about' ? 'font-bold shadow-[inset_0_-2px_0_var(--color-role)]' : ''}`}
              >
                關於測試咖
              </span>
            </DropdownMenuItem>
            <DropdownMenuItem
              render={<Link to="/roadmap" />}
              className="focus:bg-platform-soft min-h-12 rounded-none px-4 text-base"
            >
              <span
                className={`py-2 ${pathname === '/roadmap' ? 'font-bold shadow-[inset_0_-2px_0_var(--color-role)]' : ''}`}
              >
                未來規劃
              </span>
            </DropdownMenuItem>
            <DropdownMenuSeparator className="bg-line mx-0 my-2" />

            <DropdownMenuItem
              onClick={() => logout.mutate()}
              disabled={logout.isPending}
              className="text-ink-subtle focus:bg-platform-soft min-h-12 rounded-none px-4 text-base"
            >
              <span className="flex translate-y-0.25">
                <LogoutIcon />
              </span>
              登出
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </nav>
    </header>
  )
}
