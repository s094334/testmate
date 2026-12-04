import { useLocation, useNavigate } from 'react-router'
import { ChevronDownIcon } from '@/components/icons/ChevronDownIcon'

// Opened straight from a link or the address bar, there is no page of ours to
// go back to (location.key is 'default'), so go to the home page instead.
export function BackButton() {
  const navigate = useNavigate()
  const location = useLocation()

  return (
    <button
      type="button"
      onClick={() =>
        location.key === 'default' ? navigate('/') : navigate(-1)
      }
      className="link inline-flex min-h-11 cursor-pointer items-center gap-1.5 self-start font-medium"
    >
      <ChevronDownIcon className="rotate-90" />
      上一頁
    </button>
  )
}
