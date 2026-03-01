import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import type { Manifest } from '../../types/manifest'
import { api } from '../../api/client'
import { cn } from '../../lib/cn'

type Tab = 'services' | 'associations' | 'aliases' | 'overrides'

interface ManifestViewerProps {
  manifest: Manifest
  team: string
}

export function ManifestViewer({ manifest, team }: ManifestViewerProps) {
  const [tab, setTab] = useState<Tab>('services')
  const qc = useQueryClient()

  const removeSvc = useMutation({
    mutationFn: (key: string) => api.removeService(team, key),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['manifest', team] })
      qc.invalidateQueries({ queryKey: ['overlay', team] })
    },
  })

  const removeAlias = useMutation({
    mutationFn: (alias: string) => api.removeAlias(team, alias),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['manifest', team] })
      qc.invalidateQueries({ queryKey: ['overlay', team] })
    },
  })

  const removeAssoc = useMutation({
    mutationFn: ({ serviceKey, linkedTeam, linkedKey }: { serviceKey: string; linkedTeam: string; linkedKey: string }) =>
      api.removeAssociation(team, serviceKey, linkedTeam, linkedKey),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['manifest', team] })
      qc.invalidateQueries({ queryKey: ['overlay', team] })
    },
  })

  const removeOverride = useMutation({
    mutationFn: (canonicalName: string) => api.removeCanonicalOverride(team, canonicalName),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['manifest', team] })
      qc.invalidateQueries({ queryKey: ['overlay', team] })
    },
  })

  const tabs: { key: Tab; label: string; count: number }[] = [
    { key: 'services', label: 'Services', count: manifest.services.length },
    { key: 'associations', label: 'Associations', count: manifest.associations.length },
    { key: 'aliases', label: 'Aliases', count: manifest.aliases.length },
    { key: 'overrides', label: 'Overrides', count: manifest.canonical_overrides.length },
  ]

  return (
    <div>
      <div className="flex border-b border-gray-800 mb-4">
        {tabs.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={cn(
              'px-4 py-2 text-sm transition-colors border-b-2 -mb-px',
              tab === t.key
                ? 'text-white border-blue-500'
                : 'text-gray-500 border-transparent hover:text-gray-300',
            )}
          >
            {t.label} ({t.count})
          </button>
        ))}
      </div>

      {tab === 'services' && (
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="text-xs text-gray-500 uppercase border-b border-gray-800">
              <th className="py-2 pr-4">Key</th>
              <th className="py-2 pr-4">Name</th>
              <th className="py-2 pr-4">Description</th>
              <th className="py-2 text-right">Action</th>
            </tr>
          </thead>
          <tbody>
            {manifest.services.map((s) => (
              <tr key={s.key} className="border-b border-gray-800/50">
                <td className="py-2 pr-4 font-mono text-xs text-gray-300">{s.key}</td>
                <td className="py-2 pr-4 text-gray-300">{s.name}</td>
                <td className="py-2 pr-4 text-gray-500 text-xs max-w-xs truncate">{s.description}</td>
                <td className="py-2 text-right">
                  <button
                    onClick={() => removeSvc.mutate(s.key)}
                    className="text-xs text-red-400 hover:text-red-300 transition-colors"
                  >
                    Remove
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {tab === 'associations' && (
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="text-xs text-gray-500 uppercase border-b border-gray-800">
              <th className="py-2 pr-4">Service</th>
              <th className="py-2 pr-4">Dependency</th>
              <th className="py-2 pr-4">Linked</th>
              <th className="py-2 pr-4">Type</th>
              <th className="py-2 text-right">Action</th>
            </tr>
          </thead>
          <tbody>
            {manifest.associations.map((a, i) => {
              const slash = a.linked_service_key.indexOf('/')
              const linkedTeam = slash >= 0 ? a.linked_service_key.slice(0, slash) : ''
              const linkedKey = slash >= 0 ? a.linked_service_key.slice(slash + 1) : a.linked_service_key
              return (
                <tr key={i} className="border-b border-gray-800/50">
                  <td className="py-2 pr-4 font-mono text-xs text-gray-300">{a.service_key}</td>
                  <td className="py-2 pr-4 text-gray-300">{a.dependency_name}</td>
                  <td className="py-2 pr-4 font-mono text-xs text-gray-500">{a.linked_service_key}</td>
                  <td className="py-2 pr-4 text-xs text-gray-500">{a.association_type}</td>
                  <td className="py-2 text-right">
                    <button
                      onClick={() => removeAssoc.mutate({ serviceKey: a.service_key, linkedTeam, linkedKey })}
                      className="text-xs text-red-400 hover:text-red-300 transition-colors"
                    >
                      Remove
                    </button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      )}

      {tab === 'aliases' && (
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="text-xs text-gray-500 uppercase border-b border-gray-800">
              <th className="py-2 pr-4">Alias</th>
              <th className="py-2 pr-4">Canonical Name</th>
              <th className="py-2 text-right">Action</th>
            </tr>
          </thead>
          <tbody>
            {manifest.aliases.map((a) => (
              <tr key={a.alias} className="border-b border-gray-800/50">
                <td className="py-2 pr-4 font-mono text-xs text-gray-300">{a.alias}</td>
                <td className="py-2 pr-4 text-gray-300">{a.canonical_name}</td>
                <td className="py-2 text-right">
                  <button
                    onClick={() => removeAlias.mutate(a.alias)}
                    className="text-xs text-red-400 hover:text-red-300 transition-colors"
                  >
                    Remove
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {tab === 'overrides' && (
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="text-xs text-gray-500 uppercase border-b border-gray-800">
              <th className="py-2 pr-4">Canonical Name</th>
              <th className="py-2 pr-4">Contact</th>
              <th className="py-2 pr-4">Impact</th>
              <th className="py-2 text-right">Action</th>
            </tr>
          </thead>
          <tbody>
            {manifest.canonical_overrides.map((o) => (
              <tr key={o.canonical_name} className="border-b border-gray-800/50">
                <td className="py-2 pr-4 font-mono text-xs text-gray-300">{o.canonical_name}</td>
                <td className="py-2 pr-4 text-xs text-gray-500">{JSON.stringify(o.contact)}</td>
                <td className="py-2 pr-4 text-xs text-gray-500 max-w-xs truncate">{o.impact}</td>
                <td className="py-2 text-right">
                  <button
                    onClick={() => removeOverride.mutate(o.canonical_name)}
                    className="text-xs text-red-400 hover:text-red-300 transition-colors"
                  >
                    Remove
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}
