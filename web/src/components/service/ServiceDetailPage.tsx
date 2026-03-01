import { useParams } from 'react-router-dom'
import { useRootData } from '../../hooks/use-root-data'
import { useHealth } from '../../hooks/use-health'
import { PageShell } from '../layout/PageShell'
import { HealthStatusList } from './HealthStatusList'
import { FailureControls } from './FailureControls'
import { cn } from '../../lib/cn'

const layerBadge: Record<string, string> = {
  data: 'bg-blue-500/20 text-blue-400',
  domain: 'bg-purple-500/20 text-purple-400',
  api: 'bg-green-500/20 text-green-400',
  gateway: 'bg-orange-500/20 text-orange-400',
}

export function ServiceDetailPage() {
  const { team, key } = useParams<{ team: string; key: string }>()
  const { data: rootData } = useRootData()
  const { data: healthData, isLoading, error } = useHealth(team!, key!)

  const teamData = rootData?.teams.find((t) => t.team === team)
  const service = teamData?.services.find((s) => s.key === key)

  return (
    <PageShell
      title={key || 'Service'}
      breadcrumbs={[
        { label: 'Overview', to: '/' },
        { label: team || '', to: `/teams/${team}` },
        { label: key || '' },
      ]}
    >
      {service && (
        <div className="mb-6">
          <p className="text-sm text-gray-400 mb-2">{service.name}</p>
          <div className="flex items-center gap-3">
            <span className={cn('text-xs px-2 py-0.5 rounded-full', layerBadge[service.category] || 'bg-gray-700 text-gray-300')}>
              {service.category}
            </span>
            <span className="text-xs text-gray-500">Layer {service.layer}</span>
            {service.dependencies.length > 0 && (
              <span className="text-xs text-gray-500">
                Deps: {service.dependencies.join(', ')}
              </span>
            )}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <h3 className="text-lg font-semibold text-white mb-3">Dependency Health</h3>
          {isLoading && <p className="text-gray-400 text-sm">Loading health data...</p>}
          {error && <p className="text-red-400 text-sm">Error: {error.message}</p>}
          {healthData && <HealthStatusList statuses={healthData} />}
          {healthData && healthData.length === 0 && (
            <p className="text-sm text-gray-500">No upstream dependencies</p>
          )}
          <p className="text-xs text-gray-600 mt-2">Auto-refreshes every 15s</p>
        </div>
        <div>
          <FailureControls team={team!} serviceKey={key!} />
        </div>
      </div>
    </PageShell>
  )
}
