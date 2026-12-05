import { cn } from 'cn'

// From `shadcn add skeleton`, trimmed like toast.tsx: the project's color
// instead of shadcn's, and no pulsing for people who turn motion down
function Skeleton({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="skeleton"
      className={cn(
        'bg-platform-soft animate-pulse rounded-md motion-reduce:animate-none',
        className
      )}
      {...props}
    />
  )
}

export { Skeleton }
