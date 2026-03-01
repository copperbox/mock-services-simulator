import { cn } from '../../lib/cn'

type Status = 'healthy' | 'unhealthy' | 'unknown'

const statusColors: Record<Status, string> = {
  healthy: 'bg-green-500',
  unhealthy: 'bg-red-500',
  unknown: 'bg-yellow-500',
}

interface StatusBadgeProps {
  status: Status
  label?: string
  className?: string
}

export function StatusBadge({ status, label, className }: StatusBadgeProps) {
  return (
    <span className={cn('inline-flex items-center gap-1.5', className)}>
      <span className={cn('h-2.5 w-2.5 rounded-full', statusColors[status])} />
      {label && <span className="text-sm text-gray-300">{label}</span>}
    </span>
  )
}
