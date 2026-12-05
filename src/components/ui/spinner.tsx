import { cn } from 'cn'
import { Loader2Icon } from 'lucide-react'

// From `shadcn add spinner`, trimmed like toast.tsx: no role or aria-*, and no
// spinning for people who turn motion down. The color is currentColor, so it
// follows the text of the button it sits in.
function Spinner({ className, ...props }: React.ComponentProps<'svg'>) {
  return (
    <Loader2Icon
      data-slot="spinner"
      className={cn(
        'size-4 animate-spin motion-reduce:animate-none',
        className
      )}
      {...props}
    />
  )
}

export { Spinner }
