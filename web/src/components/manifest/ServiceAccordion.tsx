import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import type { ManifestService, ManifestAssociation } from '../../types/manifest'
import { api } from '../../api/client'
import { EditableField } from './EditableField'

interface ServiceAccordionProps {
  team: string
  service: ManifestService
  associations: ManifestAssociation[]
}

const ASSOCIATION_TYPES: ManifestAssociation['association_type'][] = [
  'api_call', 'database', 'message_queue', 'cache', 'other',
]

export function ServiceAccordion({ team, service, associations }: ServiceAccordionProps) {
  const [open, setOpen] = useState(false)
  const qc = useQueryClient()

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['manifest', team] })
    qc.invalidateQueries({ queryKey: ['overlay', team] })
  }

  // Remove service
  const removeSvc = useMutation({ mutationFn: () => api.removeService(team, service.key), onSuccess: invalidate })

  // Association mutations
  const [assocName, setAssocName] = useState('')
  const [assocLinked, setAssocLinked] = useState('')
  const [assocType, setAssocType] = useState<ManifestAssociation['association_type']>('api_call')
  const addAssoc = useMutation({
    mutationFn: () =>
      api.addAssociation(team, {
        service_key: service.key,
        dependency_name: assocName,
        linked_service_key: assocLinked,
        association_type: assocType,
      }),
    onSuccess: () => { invalidate(); setAssocName(''); setAssocLinked('') },
  })
  const removeAssoc = useMutation({
    mutationFn: ({ serviceKey, linkedTeam, linkedKey }: { serviceKey: string; linkedTeam: string; linkedKey: string }) =>
      api.removeAssociation(team, serviceKey, linkedTeam, linkedKey),
    onSuccess: invalidate,
  })

  return (
    <div className="bg-gray-900 border border-gray-800 rounded-lg">
      <button
        onClick={() => setOpen(!open)}
        className="w-full px-4 py-3 text-left flex items-center gap-3 hover:bg-gray-800/50 transition-colors rounded-lg"
      >
        <span className="text-xs text-gray-500">{open ? '▼' : '▶'}</span>
        <span className="font-mono text-sm text-gray-200">{service.key}</span>
        <span className="text-sm text-gray-500">{service.name}</span>
      </button>

      {open && (
        <div className="px-4 pb-4 border-t border-gray-800 space-y-5 pt-4">
          {/* Fields */}
          <div>
            <h4 className="text-xs font-medium text-gray-400 uppercase mb-2">Fields</h4>
            <div className="space-y-1.5">
              <EditableField team={team} serviceKey={service.key} field="name" value={service.name} label="Name" />
              <EditableField team={team} serviceKey={service.key} field="description" value={service.description} label="Description" />
              <EditableField team={team} serviceKey={service.key} field="health_endpoint" value={service.health_endpoint} label="Health endpoint" />
              <EditableField team={team} serviceKey={service.key} field="metrics_endpoint" value={service.metrics_endpoint} label="Metrics endpoint" />
              <EditableField team={team} serviceKey={service.key} field="poll_interval_ms" value={service.poll_interval_ms} label="Poll interval (ms)" />
            </div>
          </div>

          {/* Dependencies (Associations) */}
          <div>
            <h4 className="text-xs font-medium text-gray-400 uppercase mb-2">Dependencies</h4>
            {associations.length === 0 && <p className="text-xs text-gray-600 mb-2">No dependencies</p>}
            {[...associations].sort((a, b) => a.dependency_name.localeCompare(b.dependency_name)).map((a, i) => {
              const slash = a.linked_service_key.indexOf('/')
              const linkedTeam = slash >= 0 ? a.linked_service_key.slice(0, slash) : ''
              const linkedKey = slash >= 0 ? a.linked_service_key.slice(slash + 1) : a.linked_service_key
              return (
                <div key={i} className="flex items-center gap-2 text-sm mb-1">
                  <span className="text-gray-300 text-xs">{a.dependency_name}</span>
                  <span className="font-mono text-xs text-gray-500">{a.linked_service_key}</span>
                  <span className="text-xs text-gray-600">{a.association_type}</span>
                  <button
                    onClick={() => removeAssoc.mutate({ serviceKey: a.service_key, linkedTeam, linkedKey })}
                    className="text-xs text-red-400 hover:text-red-300 transition-colors shrink-0"
                  >
                    Remove
                  </button>
                </div>
              )
            })}
            <div className="flex items-center gap-2 mt-2">
              <input
                type="text"
                value={assocName}
                onChange={(e) => setAssocName(e.target.value)}
                placeholder="Dependency name"
                className="bg-gray-800 border border-gray-700 rounded px-2 py-1 text-sm text-gray-200 flex-1"
              />
              <input
                type="text"
                value={assocLinked}
                onChange={(e) => setAssocLinked(e.target.value)}
                placeholder="team/key"
                className="bg-gray-800 border border-gray-700 rounded px-2 py-1 text-sm text-gray-200 flex-1"
              />
              <select
                value={assocType}
                onChange={(e) => setAssocType(e.target.value as ManifestAssociation['association_type'])}
                className="bg-gray-800 border border-gray-700 rounded px-2 py-1 text-sm text-gray-200"
              >
                {ASSOCIATION_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
              <button
                onClick={() => addAssoc.mutate()}
                disabled={!assocName || !assocLinked || addAssoc.isPending}
                className="px-2 py-1 text-xs bg-blue-600 hover:bg-blue-500 text-white rounded disabled:opacity-50 transition-colors"
              >
                Add
              </button>
            </div>
            {addAssoc.error && <p className="text-xs text-red-400 mt-1">{addAssoc.error.message}</p>}
          </div>

          {/* Remove Service */}
          <div className="pt-2 border-t border-gray-800">
            <button
              onClick={() => removeSvc.mutate()}
              disabled={removeSvc.isPending}
              className="px-3 py-1.5 text-sm bg-red-600/20 hover:bg-red-600/30 text-red-400 border border-red-500/30 rounded transition-colors disabled:opacity-50"
            >
              Remove Service "{service.key}"
            </button>
            {removeSvc.error && <p className="text-xs text-red-400 mt-1">{removeSvc.error.message}</p>}
          </div>
        </div>
      )}
    </div>
  )
}
