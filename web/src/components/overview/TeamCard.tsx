import { Link } from 'react-router-dom'
import type { TeamInfo } from '../../types/root'

const layerColors: Record<string, string> = {
  data: 'bg-blue-500/20 text-blue-400',
  domain: 'bg-purple-500/20 text-purple-400',
  api: 'bg-green-500/20 text-green-400',
  gateway: 'bg-orange-500/20 text-orange-400',
}

interface TeamCardProps {
  team: TeamInfo
}

export function TeamCard({ team }: TeamCardProps) {
  const layerCounts = team.services.reduce<Record<string, number>>((acc, s) => {
    acc[s.category] = (acc[s.category] || 0) + 1
    return acc
  }, {})

  return (
    <Link
      to={`/teams/${team.team}`}
      className="block bg-gray-900 border border-gray-800 rounded-lg p-5 hover:border-gray-600 transition-colors"
    >
      <h3 className="text-lg font-semibold text-white mb-1">{team.team}</h3>
      <p className="text-sm text-gray-400 mb-3">{team.services.length} services</p>
      <div className="flex flex-wrap gap-2">
        {Object.entries(layerCounts).map(([category, count]) => (
          <span
            key={category}
            className={`text-xs px-2 py-0.5 rounded-full ${layerColors[category] || 'bg-gray-700 text-gray-300'}`}
          >
            {category}: {count}
          </span>
        ))}
      </div>
    </Link>
  )
}
