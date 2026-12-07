import { useLocation, useNavigate } from 'react-router'
import { BottomBar } from '@/components/BottomBar'
import { ChevronDownIcon } from '@/components/icons/ChevronDownIcon'

// Opened straight from a link or the address bar, there is no page of ours to
// go back to (location.key is 'default'), so go to the home page instead.
// On phones it is a bar fixed at the bottom, like the other pages.
export function BackButton() {
  const navigate = useNavigate()
  const location = useLocation()
  const goBack = () =>
    location.key === 'default' ? navigate('/') : navigate(-1)

  return (
    <>
      <button
        type="button"
        onClick={goBack}
        className="link tablet:inline-flex hidden min-h-11 cursor-pointer items-center gap-1.5 self-start font-medium"
      >
        <ChevronDownIcon className="rotate-90" />
        上一頁
      </button>

      <BottomBar className="border-line bg-surface tablet:hidden fixed inset-x-0 bottom-0 z-5 flex border-t px-4 py-3">
        <button
          type="button"
          onClick={goBack}
          className="btn btn-secondary flex-1 gap-1.5 px-4"
        >
          <ChevronDownIcon className="size-4.5 rotate-90" />
          上一頁
        </button>
      </BottomBar>
    </>
  )
}
