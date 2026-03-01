import type { ServiceInfo } from '../../types/root'

const layerFills: Record<string, string> = {
  data: '#3b82f6',
  domain: '#a855f7',
  api: '#22c55e',
  gateway: '#f97316',
}

const LAYER_LABELS = ['data', 'domain', 'api', 'gateway']

interface DependencyGraphProps {
  services: ServiceInfo[]
}

export function DependencyGraph({ services }: DependencyGraphProps) {
  const teamKeys = new Set(services.map((s) => s.key))

  // Group services by layer
  const layers = new Map<number, ServiceInfo[]>()
  for (const s of services) {
    const list = layers.get(s.layer) || []
    list.push(s)
    layers.set(s.layer, list)
  }

  const maxLayer = Math.max(...Array.from(layers.keys()), 0)
  const nodeW = 140
  const nodeH = 36
  const layerSpacing = 100
  const padding = 60
  const svgHeight = (maxLayer + 1) * layerSpacing + padding * 2
  const maxInLayer = Math.max(...Array.from(layers.values()).map((l) => l.length), 1)
  const svgWidth = Math.max(maxInLayer * (nodeW + 40) + padding * 2, 500)

  // Compute positions
  const positions = new Map<string, { x: number; y: number }>()
  for (const [layer, svcs] of layers) {
    const y = svgHeight - (layer * layerSpacing) - padding - nodeH / 2
    svcs.forEach((s, i) => {
      const x = ((i + 1) * svgWidth) / (svcs.length + 1) - nodeW / 2
      positions.set(s.key, { x, y })
    })
  }

  // Collect edges (only within team)
  const edges: { from: string; to: string }[] = []
  for (const s of services) {
    for (const dep of s.dependencies) {
      if (teamKeys.has(dep)) {
        edges.push({ from: s.key, to: dep })
      }
    }
  }

  return (
    <div className="overflow-x-auto bg-gray-900 border border-gray-800 rounded-lg p-4">
      <svg width={svgWidth} height={svgHeight} className="block mx-auto">
        {/* Layer labels */}
        {Array.from(layers.keys())
          .sort((a, b) => a - b)
          .map((layer) => {
            const y = svgHeight - (layer * layerSpacing) - padding
            return (
              <text
                key={`label-${layer}`}
                x={12}
                y={y}
                fill="#6b7280"
                fontSize={11}
                dominantBaseline="middle"
              >
                {LAYER_LABELS[layer] || `L${layer}`}
              </text>
            )
          })}

        {/* Edges */}
        {edges.map(({ from, to }) => {
          const fromPos = positions.get(from)
          const toPos = positions.get(to)
          if (!fromPos || !toPos) return null
          return (
            <line
              key={`${from}-${to}`}
              x1={fromPos.x + nodeW / 2}
              y1={fromPos.y + nodeH}
              x2={toPos.x + nodeW / 2}
              y2={toPos.y}
              stroke="#4b5563"
              strokeWidth={1.5}
              markerEnd="url(#arrow)"
            />
          )
        })}

        {/* Arrow marker */}
        <defs>
          <marker id="arrow" viewBox="0 0 10 10" refX={10} refY={5} markerWidth={8} markerHeight={8} orient="auto">
            <path d="M 0 0 L 10 5 L 0 10 z" fill="#4b5563" />
          </marker>
        </defs>

        {/* Nodes */}
        {services.map((s) => {
          const pos = positions.get(s.key)
          if (!pos) return null
          const fill = layerFills[s.category] || '#6b7280'
          return (
            <g key={s.key}>
              <rect
                x={pos.x}
                y={pos.y}
                width={nodeW}
                height={nodeH}
                rx={6}
                fill={fill}
                fillOpacity={0.15}
                stroke={fill}
                strokeWidth={1.5}
              />
              <text
                x={pos.x + nodeW / 2}
                y={pos.y + nodeH / 2}
                textAnchor="middle"
                dominantBaseline="middle"
                fill="#e5e7eb"
                fontSize={11}
                fontFamily="monospace"
              >
                {s.key.length > 18 ? s.key.slice(0, 16) + '..' : s.key}
              </text>
            </g>
          )
        })}
      </svg>
    </div>
  )
}
