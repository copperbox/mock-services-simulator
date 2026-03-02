import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import type { ManifestCanonicalOverride } from '../../types/manifest'
import { api } from '../../api/client'

interface CanonicalOverridesSectionProps {
  team: string
  overrides: ManifestCanonicalOverride[]
}

export function CanonicalOverridesSection({ team, overrides }: CanonicalOverridesSectionProps) {
  const [newCanonical, setNewCanonical] = useState('')
  const [newContact, setNewContact] = useState('{}')
  const [newImpact, setNewImpact] = useState('')
  const qc = useQueryClient()

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['manifest', team] })
    qc.invalidateQueries({ queryKey: ['overlay', team] })
  }

  const addOverride = useMutation({
    mutationFn: () => {
      const contact = JSON.parse(newContact)
      return api.addCanonicalOverride(team, { canonical_name: newCanonical, contact, impact: newImpact })
    },
    onSuccess: () => { invalidate(); setNewCanonical(''); setNewContact('{}'); setNewImpact('') },
  })
  const removeOverride = useMutation({
    mutationFn: (canonicalName: string) => api.removeCanonicalOverride(team, canonicalName),
    onSuccess: invalidate,
  })

  return (
    <section className="mb-6">
      <h3 className="text-lg font-semibold text-white mb-3">Canonical Overrides</h3>
      <div className="bg-gray-900 border border-gray-800 rounded-lg p-4 space-y-3">
        {overrides.length === 0 && <p className="text-sm text-gray-600">No canonical overrides defined</p>}

        {[...overrides].sort((a, b) => a.canonical_name.localeCompare(b.canonical_name)).map((o) => (
          <div key={o.canonical_name} className="flex items-center gap-3 text-sm">
            <span className="font-mono text-xs text-gray-200 shrink-0">{o.canonical_name}</span>
            <span className="text-xs text-gray-500">{JSON.stringify(o.contact)}</span>
            <span className="text-xs text-gray-400 truncate">{o.impact}</span>
            <button
              onClick={() => removeOverride.mutate(o.canonical_name)}
              className="text-xs text-red-400 hover:text-red-300 transition-colors shrink-0 ml-auto"
            >
              Remove
            </button>
          </div>
        ))}

        <div className="flex items-center gap-2 pt-2 border-t border-gray-800">
          <input
            type="text"
            value={newCanonical}
            onChange={(e) => setNewCanonical(e.target.value)}
            placeholder="Canonical name"
            className="bg-gray-800 border border-gray-700 rounded px-2 py-1 text-sm text-gray-200 w-36"
          />
          <input
            type="text"
            value={newContact}
            onChange={(e) => setNewContact(e.target.value)}
            placeholder='{"team":"..."}'
            className="bg-gray-800 border border-gray-700 rounded px-2 py-1 text-sm text-gray-200 w-40"
          />
          <input
            type="text"
            value={newImpact}
            onChange={(e) => setNewImpact(e.target.value)}
            placeholder="Impact"
            className="bg-gray-800 border border-gray-700 rounded px-2 py-1 text-sm text-gray-200 flex-1"
            onKeyDown={(e) => { if (e.key === 'Enter' && newCanonical && newImpact) addOverride.mutate() }}
          />
          <button
            onClick={() => addOverride.mutate()}
            disabled={!newCanonical || !newImpact || addOverride.isPending}
            className="px-2 py-1 text-xs bg-blue-600 hover:bg-blue-500 text-white rounded disabled:opacity-50 transition-colors"
          >
            Add Override
          </button>
        </div>
        {addOverride.error && <p className="text-xs text-red-400">{addOverride.error.message}</p>}
      </div>
    </section>
  )
}
