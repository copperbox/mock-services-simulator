import { useParams, Link } from 'react-router-dom'
import { useRootData } from '../../hooks/use-root-data'
import { PageShell } from '../layout/PageShell'
import { ServiceRow } from './ServiceRow'
import { DependencyGraph } from './DependencyGraph'

export function TeamDetailPage() {
  const { team } = useParams<{ team: string }>()
  const { data, isLoading, error } = useRootData()

  if (isLoading) return <PageShell title="Loading..."><p className="text-gray-400">Loading...</p></PageShell>
  if (error) return <PageShell title="Error"><p className="text-red-400">Error: {error.message}</p></PageShell>

  const teamData = data?.teams.find((t) => t.team === team)
  if (!teamData) {
    return <PageShell title="Not Found"><p className="text-gray-400">Team &quot;{team}&quot; not found</p></PageShell>
  }

  return (
    <PageShell
      title={teamData.team}
      breadcrumbs={[
        { label: 'Overview', to: '/' },
        { label: teamData.team },
      ]}
    >
      <div className="flex items-center gap-4 mb-6">
        <span className="text-sm text-gray-400">{teamData.services.length} services</span>
        <Link
          to={`/teams/${team}/manifest`}
          className="text-sm text-blue-400 hover:text-blue-300 transition-colors"
        >
          View manifest
        </Link>
      </div>

      <section className="mb-8">
        <h3 className="text-lg font-semibold text-white mb-3">Dependency Graph</h3>
        <DependencyGraph services={teamData.services} />
      </section>

      <section>
        <h3 className="text-lg font-semibold text-white mb-3">Services</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-gray-700 text-xs text-gray-500 uppercase">
                <th className="py-2 pr-4">Service</th>
                <th className="py-2 pr-4">Layer</th>
                <th className="py-2 pr-4">Dependencies</th>
                <th className="py-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {teamData.services.map((s) => (
                <ServiceRow key={s.key} service={s} team={teamData.team} />
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </PageShell>
  )
}
