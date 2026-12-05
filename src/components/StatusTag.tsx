import { CardIcon } from '@/components/icons/CardIcon'
import { CheckIcon } from '@/components/icons/CheckIcon'
import { ClockIcon } from '@/components/icons/ClockIcon'
import { CrossIcon } from '@/components/icons/CrossIcon'
import { ExclamationIcon } from '@/components/icons/ExclamationIcon'
import { LockIcon } from '@/components/icons/LockIcon'
import { MinusCircleIcon } from '@/components/icons/MinusCircleIcon'
import { PenIcon } from '@/components/icons/PenIcon'
import { WarningIcon } from '@/components/icons/WarningIcon'
import { statusLabels } from '@/labels'
import type { ProjectStatus } from '@/types/project'

export function StatusTag({
  status,
  needsAction,
}: {
  status: ProjectStatus
  needsAction?: boolean
}) {
  return (
    <span
      className={`relative inline-flex items-center gap-1.5 rounded-[4px] px-3 py-0.5 font-bold whitespace-nowrap ${
        {
          FUNDED: 'bg-platform-soft text-platform-strong',
          TESTING: 'bg-status-progress-bg text-status-progress-text',
          SUBMITTED: 'bg-status-pending-bg text-status-pending-text',
          PENDING_NDA: 'bg-status-pending-bg text-status-pending-text',
          PENDING_PAYMENT: 'bg-status-pending-bg text-status-pending-text',
          DISPUTED: 'bg-status-dispute-bg text-status-dispute-text',
          COMPLETED: 'border-ink bg-surface text-ink border',
          CANCELLED: 'border-ink bg-surface text-ink border',
          REFUNDED: 'border-ink bg-surface text-ink border',
        }[status]
      }`}
    >
      <span className="flex translate-y-px">
        {
          {
            PENDING_NDA: <PenIcon />,
            PENDING_PAYMENT: <CardIcon />,
            FUNDED: <LockIcon />,
            TESTING: <MinusCircleIcon className="size-4" />,
            SUBMITTED: <ClockIcon />,
            DISPUTED: <WarningIcon />,
            COMPLETED: <CheckIcon />,
            CANCELLED: <CrossIcon />,
            REFUNDED: <CrossIcon />,
          }[status]
        }
      </span>
      {statusLabels[status]}

      {needsAction && (
        <span className="bg-alert text-surface absolute -top-[9px] -right-[9px] flex size-[18px] items-center justify-center rounded-full shadow-[0_0_0_2px_var(--color-surface)]">
          <ExclamationIcon />
        </span>
      )}
    </span>
  )
}
