import { Link } from 'react-router-dom'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import type { ServiceInfo } from '../../types/root'
import { api } from '../../api/client'
import { cn } from '../../lib/cn'

const layerBadge: Record<string, string> = {
  data: 'bg-blue-500/20 text-blue-400',
  domain: 'bg-purple-500/20 text-purple-400',
  api: 'bg-green-500/20 text-green-400',
  gateway: 'bg-orange-500/20 text-orange-400',
}

interface ServiceRowProps {
  service: ServiceInfo
  team: string
}

export function ServiceRow({ service, team }: ServiceRowProps) {
  const qc = useQueryClient()
  const failureMutation = useMutation({
    mutationFn: () => api.insertFailure(team, service.key, false),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['health', team, service.key] })
    },
  })

  return (
    <tr className="border-b border-gray-800 hover:bg-gray-900/50">
      <td className="py-3 pr-4">
        <Link
          to={`/teams/${team}/services/${service.key}`}
          className="text-sm font-medium text-gray-200 hover:text-white transition-colors"
        >
          {service.key}
        </Link>
        <p className="text-xs text-gray-500">{service.name}</p>
      </td>
      <td className="py-3 pr-4">
        <span className={cn('text-xs px-2 py-0.5 rounded-full', layerBadge[service.category] || 'bg-gray-700 text-gray-300')}>
          {service.category}
        </span>
      </td>
      <td className="py-3 pr-4 text-xs text-gray-500">
        {service.dependencies.length > 0 ? service.dependencies.join(', ') : 'none'}
      </td>
      <td className="py-3 text-right">
        <Link
          to={`/teams/${team}/services/${service.key}`}
          className="text-xs text-gray-400 hover:text-white mr-3 transition-colors"
        >
          health
        </Link>
        <button
          onClick={() => failureMutation.mutate()}
          disabled={failureMutation.isPending}
          className="text-xs text-red-400 hover:text-red-300 transition-colors disabled:opacity-50"
        >
          toggle failure
        </button>
      </td>
    </tr>
  )
}
