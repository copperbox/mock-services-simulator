import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '../../../api/client'

interface AddCanonicalOverrideFormProps {
  team: string
}

export function AddCanonicalOverrideForm({ team }: AddCanonicalOverrideFormProps) {
  const [canonicalName, setCanonicalName] = useState('')
  const [contactJson, setContactJson] = useState('{}')
  const [impact, setImpact] = useState('')
  const qc = useQueryClient()

  const mutation = useMutation({
    mutationFn: () => {
      const contact = JSON.parse(contactJson)
      return api.addCanonicalOverride(team, { canonical_name: canonicalName, contact, impact })
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['manifest', team] })
      qc.invalidateQueries({ queryKey: ['overlay', team] })
      setCanonicalName('')
      setContactJson('{}')
      setImpact('')
    },
  })

  return (
    <div className="space-y-2">
      <h5 className="text-xs font-medium text-gray-400 uppercase">Add Canonical Override</h5>
      <input
        type="text"
        value={canonicalName}
        onChange={(e) => setCanonicalName(e.target.value)}
        placeholder="Canonical name"
        className="w-full bg-gray-800 border border-gray-700 rounded px-3 py-1.5 text-sm text-gray-200"
      />
      <input
        type="text"
        value={contactJson}
        onChange={(e) => setContactJson(e.target.value)}
        placeholder='Contact JSON e.g. {"team":"platform"}'
        className="w-full bg-gray-800 border border-gray-700 rounded px-3 py-1.5 text-sm text-gray-200"
      />
      <input
        type="text"
        value={impact}
        onChange={(e) => setImpact(e.target.value)}
        placeholder="Impact description"
        className="w-full bg-gray-800 border border-gray-700 rounded px-3 py-1.5 text-sm text-gray-200"
      />
      <button
        onClick={() => mutation.mutate()}
        disabled={!canonicalName || !impact || mutation.isPending}
        className="w-full px-3 py-1.5 text-sm bg-blue-600 hover:bg-blue-500 text-white rounded disabled:opacity-50 transition-colors"
      >
        Add Override
      </button>
      {mutation.error && <p className="text-xs text-red-400">{mutation.error.message}</p>}
    </div>
  )
}
