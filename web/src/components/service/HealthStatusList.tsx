import type { DependencyStatus } from '../../types/health'
import { StatusBadge } from '../layout/StatusBadge'

interface HealthStatusListProps {
  statuses: DependencyStatus[]
}

export function HealthStatusList({ statuses }: HealthStatusListProps) {
  if (statuses.length === 0) {
    return <p className="text-sm text-gray-500">No dependencies to monitor</p>
  }

  return (
    <div className="space-y-3">
      {statuses.map((dep) => (
        <div key={dep.name} className="bg-gray-900 border border-gray-800 rounded-lg p-4">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <StatusBadge status={dep.status} />
              <span className="text-sm font-medium text-gray-200">{dep.name}</span>
            </div>
            {dep.latencyMs !== null && (
              <span className="text-xs text-gray-500">{dep.latencyMs}ms</span>
            )}
          </div>
          <p className="text-xs text-gray-500 mb-1">{dep.description}</p>
          {dep.impact && <p className="text-xs text-gray-600">{dep.impact}</p>}
          {dep.errorMessage && (
            <p className="text-xs text-red-400 mt-1">{dep.errorMessage}</p>
          )}
          {dep.lastChecked && (
            <p className="text-xs text-gray-600 mt-1">
              Last checked: {new Date(dep.lastChecked).toLocaleTimeString()}
            </p>
          )}
        </div>
      ))}
    </div>
  )
}
