import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '../../../api/client'
import type { ManifestAssociation } from '../../../types/manifest'

const ASSOCIATION_TYPES: ManifestAssociation['association_type'][] = [
  'api_call', 'database', 'message_queue', 'cache', 'other',
]

interface AddAssociationFormProps {
  team: string
}

export function AddAssociationForm({ team }: AddAssociationFormProps) {
  const [serviceKey, setServiceKey] = useState('')
  const [dependencyName, setDependencyName] = useState('')
  const [linkedServiceKey, setLinkedServiceKey] = useState('')
  const [associationType, setAssociationType] = useState<ManifestAssociation['association_type']>('api_call')
  const qc = useQueryClient()

  const mutation = useMutation({
    mutationFn: () =>
      api.addAssociation(team, {
        service_key: serviceKey,
        dependency_name: dependencyName,
        linked_service_key: linkedServiceKey,
        association_type: associationType,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['manifest', team] })
      qc.invalidateQueries({ queryKey: ['overlay', team] })
      setServiceKey('')
      setDependencyName('')
      setLinkedServiceKey('')
    },
  })

  return (
    <div className="space-y-2">
      <h5 className="text-xs font-medium text-gray-400 uppercase">Add Association</h5>
      <input
        type="text"
        value={serviceKey}
        onChange={(e) => setServiceKey(e.target.value)}
        placeholder="Service key"
        className="w-full bg-gray-800 border border-gray-700 rounded px-3 py-1.5 text-sm text-gray-200"
      />
      <input
        type="text"
        value={dependencyName}
        onChange={(e) => setDependencyName(e.target.value)}
        placeholder="Dependency name"
        className="w-full bg-gray-800 border border-gray-700 rounded px-3 py-1.5 text-sm text-gray-200"
      />
      <input
        type="text"
        value={linkedServiceKey}
        onChange={(e) => setLinkedServiceKey(e.target.value)}
        placeholder="Linked service key (team/key)"
        className="w-full bg-gray-800 border border-gray-700 rounded px-3 py-1.5 text-sm text-gray-200"
      />
      <select value={associationType} onChange={(e) => setAssociationType(e.target.value as ManifestAssociation['association_type'])} className="w-full bg-gray-800 border border-gray-700 rounded px-3 py-1.5 text-sm text-gray-200">
        {ASSOCIATION_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
      </select>
      <button
        onClick={() => mutation.mutate()}
        disabled={!serviceKey || !linkedServiceKey || !associationType || mutation.isPending}
        className="w-full px-3 py-1.5 text-sm bg-blue-600 hover:bg-blue-500 text-white rounded disabled:opacity-50 transition-colors"
      >
        Add Association
      </button>
      {mutation.error && <p className="text-xs text-red-400">{mutation.error.message}</p>}
    </div>
  )
}
