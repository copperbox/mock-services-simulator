import { useRootData } from '../../hooks/use-root-data'
import { StatsBar } from './StatsBar'
import { TeamCard } from './TeamCard'

export function OverviewPage() {
  const { data, isLoading, error } = useRootData()

  if (isLoading) return <p className="text-gray-400">Loading...</p>
  if (error) return <p className="text-red-400">Error: {error.message}</p>
  if (!data) return null

  return (
    <>
      <StatsBar
        serviceCount={data.serviceCount}
        teamCount={data.teamCount}
        layers={data.layers}
      />
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {data.teams.map((team) => (
          <TeamCard key={team.team} team={team} />
        ))}
      </div>
    </>
  )
}
