import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import type { ManifestAlias } from '../../types/manifest'
import { api } from '../../api/client'

interface AliasesSectionProps {
  team: string
  aliases: ManifestAlias[]
}

export function AliasesSection({ team, aliases }: AliasesSectionProps) {
  const [newAlias, setNewAlias] = useState('')
  const [newCanonical, setNewCanonical] = useState('')
  const qc = useQueryClient()

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['manifest', team] })
    qc.invalidateQueries({ queryKey: ['overlay', team] })
  }

  const addAlias = useMutation({
    mutationFn: () => api.addAlias(team, { alias: newAlias, canonical_name: newCanonical }),
    onSuccess: () => { invalidate(); setNewAlias(''); setNewCanonical('') },
  })
  const removeAlias = useMutation({ mutationFn: (alias: string) => api.removeAlias(team, alias), onSuccess: invalidate })

  // Group aliases by canonical_name
  const grouped = new Map<string, ManifestAlias[]>()
  for (const a of aliases) {
    const list = grouped.get(a.canonical_name) ?? []
    list.push(a)
    grouped.set(a.canonical_name, list)
  }

  return (
    <section className="mb-6">
      <h3 className="text-lg font-semibold text-white mb-3">Aliases</h3>
      <div className="bg-gray-900 border border-gray-800 rounded-lg p-4 space-y-4">
        {aliases.length === 0 && <p className="text-sm text-gray-600">No aliases defined</p>}

        {[...grouped.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([canonical, items]) => (
          <div key={canonical}>
            <span className="text-xs text-gray-400 uppercase">Canonical:</span>{' '}
            <span className="font-mono text-sm text-gray-200">{canonical}</span>
            <div className="ml-4 mt-1 space-y-1">
              {[...items].sort((a, b) => a.alias.localeCompare(b.alias)).map((a) => (
                <div key={a.alias} className="flex items-center gap-2 text-sm">
                  <span className="font-mono text-xs text-gray-300">{a.alias}</span>
                  <span className="text-xs text-gray-600">→</span>
                  <span className="font-mono text-xs text-gray-500">{a.canonical_name}</span>
                  <button
                    onClick={() => removeAlias.mutate(a.alias)}
                    className="text-xs text-red-400 hover:text-red-300 transition-colors"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          </div>
        ))}

        <div className="flex items-center gap-2 pt-2 border-t border-gray-800">
          <input
            type="text"
            value={newAlias}
            onChange={(e) => setNewAlias(e.target.value)}
            placeholder="Alias (e.g. pg-main)"
            className="bg-gray-800 border border-gray-700 rounded px-2 py-1 text-sm text-gray-200 flex-1"
          />
          <input
            type="text"
            value={newCanonical}
            onChange={(e) => setNewCanonical(e.target.value)}
            placeholder="Canonical name (e.g. PostgreSQL)"
            className="bg-gray-800 border border-gray-700 rounded px-2 py-1 text-sm text-gray-200 flex-1"
            onKeyDown={(e) => { if (e.key === 'Enter' && newAlias && newCanonical) addAlias.mutate() }}
          />
          <button
            onClick={() => addAlias.mutate()}
            disabled={!newAlias || !newCanonical || addAlias.isPending}
            className="px-2 py-1 text-xs bg-blue-600 hover:bg-blue-500 text-white rounded disabled:opacity-50 transition-colors"
          >
            Add Alias
          </button>
        </div>
        {addAlias.error && <p className="text-xs text-red-400">{addAlias.error.message}</p>}
      </div>
    </section>
  )
}
