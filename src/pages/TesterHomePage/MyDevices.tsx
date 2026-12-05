import { Link } from 'react-router'
import { useProfile } from '@/api/profile'
import { PlusIcon } from '@/components/icons/PlusIcon'
import { Spinner } from '@/components/ui/spinner'
import { devicesOf } from '@/pages/TesterProfilePage/profileBody'

export function MyDevices() {
  const { data: profile, isError } = useProfile()

  return (
    <aside className="bg-surface border-ink desktop:flex desktop:mt-[47px] desktop:grow desktop:basis-75 hidden min-w-0 flex-col gap-4 rounded-md border p-6">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-subheading">我的裝置</h2>
        <Link to="/tester/profile?tab=devices" className="underline">
          編輯
        </Link>
      </div>

      {!profile ? (
        isError ? (
          <p className="text-ink-muted">裝置載入失敗，請重新整理再試一次。</p>
        ) : (
          <div className="text-ink-subtle flex justify-center py-6">
            <Spinner />
          </div>
        )
      ) : profile.devices.length === 0 ? (
        <p className="text-ink-muted">還沒有新增裝置</p>
      ) : (
        // contain-size: the list fills the card and scrolls, instead of making the page taller
        <ol className="flex min-h-0 flex-1 flex-col overflow-y-auto contain-size">
          {devicesOf(profile).map((device) => (
            <li
              key={device.id}
              className="border-line flex items-center gap-4 border-t py-3 first:border-t-0"
            >
              <span className="bg-tester-strong size-2 flex-none rounded-full" />
              <span className="flex flex-col leading-normal">
                <b className="text-[18px]">{device.name}</b>
                <span className="text-ink-subtle">{device.os}</span>
              </span>
            </li>
          ))}
        </ol>
      )}

      <Link
        to="/tester/profile?tab=devices"
        className="border-ink bg-surface mt-auto flex min-h-12 items-center justify-center gap-2 rounded-md border font-bold transition-shadow duration-150 ease-out hover:shadow-[inset_0_0_0_1px_var(--color-ink)]"
      >
        <PlusIcon />
        新增裝置
      </Link>
    </aside>
  )
}
