import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '../../../api/client'

interface AddAliasFormProps {
  team: string
}

export function AddAliasForm({ team }: AddAliasFormProps) {
  const [alias, setAlias] = useState('')
  const [canonicalName, setCanonicalName] = useState('')
  const qc = useQueryClient()

  const mutation = useMutation({
    mutationFn: () =>
      api.addAlias(team, { alias, canonical_name: canonicalName }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['manifest', team] })
      qc.invalidateQueries({ queryKey: ['overlay', team] })
      setAlias('')
      setCanonicalName('')
    },
  })

  return (
    <div className="space-y-2">
      <h5 className="text-xs font-medium text-gray-400 uppercase">Add Alias</h5>
      <input
        type="text"
        value={alias}
        onChange={(e) => setAlias(e.target.value)}
        placeholder="Alias"
        className="w-full bg-gray-800 border border-gray-700 rounded px-3 py-1.5 text-sm text-gray-200"
      />
      <input
        type="text"
        value={canonicalName}
        onChange={(e) => setCanonicalName(e.target.value)}
        placeholder="Canonical name"
        className="w-full bg-gray-800 border border-gray-700 rounded px-3 py-1.5 text-sm text-gray-200"
      />
      <button
        onClick={() => mutation.mutate()}
        disabled={!alias || !canonicalName || mutation.isPending}
        className="w-full px-3 py-1.5 text-sm bg-blue-600 hover:bg-blue-500 text-white rounded disabled:opacity-50 transition-colors"
      >
        Add Alias
      </button>
      {mutation.error && <p className="text-xs text-red-400">{mutation.error.message}</p>}
    </div>
  )
}
