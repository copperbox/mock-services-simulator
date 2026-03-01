interface StatsBarProps {
  serviceCount: number
  teamCount: number
  layers: number
}

export function StatsBar({ serviceCount, teamCount, layers }: StatsBarProps) {
  const stats = [
    { label: 'Services', value: serviceCount },
    { label: 'Teams', value: teamCount },
    { label: 'Layers', value: layers },
  ]

  return (
    <div className="grid grid-cols-3 gap-4 mb-6">
      {stats.map((stat) => (
        <div key={stat.label} className="bg-gray-900 border border-gray-800 rounded-lg px-5 py-4">
          <p className="text-sm text-gray-400">{stat.label}</p>
          <p className="text-3xl font-bold text-white mt-1">{stat.value}</p>
        </div>
      ))}
    </div>
  )
}
