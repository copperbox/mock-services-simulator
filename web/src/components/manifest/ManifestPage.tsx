import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useManifest } from '../../hooks/use-manifest'
import { api } from '../../api/client'
import { PageShell } from '../layout/PageShell'
import { ServiceAccordion } from './ServiceAccordion'
import { AliasesSection } from './AliasesSection'
import { CanonicalOverridesSection } from './CanonicalOverridesSection'
import { ManifestDiff } from './ManifestDiff'
import { OverlayInspector } from './OverlayInspector'

export function ManifestPage() {
  const { team } = useParams<{ team: string }>()
  const { current, baseline, overlay, isLoading, error, overlayLoading } = useManifest(team!)
  const qc = useQueryClient()

  const resetMutation = useMutation({
    mutationFn: () => api.resetManifest(team!),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['manifest', team] })
      qc.invalidateQueries({ queryKey: ['baseline', team] })
      qc.invalidateQueries({ queryKey: ['overlay', team] })
    },
  })

  // Add Service form state
  const [addOpen, setAddOpen] = useState(false)
  const [newKey, setNewKey] = useState('')
  const [newName, setNewName] = useState('')
  const [newDesc, setNewDesc] = useState('')

  const addServiceMutation = useMutation({
    mutationFn: () => api.addService(team!, { key: newKey, name: newName, description: newDesc || undefined }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['manifest', team] })
      qc.invalidateQueries({ queryKey: ['overlay', team] })
      setNewKey('')
      setNewName('')
      setNewDesc('')
    },
  })

  if (isLoading) return <PageShell title="Loading..."><p className="text-gray-400">Loading manifest...</p></PageShell>
  if (error) return <PageShell title="Error"><p className="text-red-400">Error: {error.message}</p></PageShell>
  if (!current || !baseline) return null

  return (
    <PageShell
      title={`${team} manifest`}
      breadcrumbs={[
        { label: 'Overview', to: '/' },
        { label: team || '', to: `/teams/${team}` },
        { label: 'manifest' },
      ]}
    >
      <div className="flex items-center gap-3 mb-6">
        <span className="text-sm text-gray-400">v{current.version}</span>
        <button
          onClick={() => resetMutation.mutate()}
          disabled={resetMutation.isPending}
          className="px-3 py-1.5 text-sm bg-gray-800 hover:bg-gray-700 text-gray-300 rounded transition-colors disabled:opacity-50"
        >
          {resetMutation.isPending ? 'Resetting...' : 'Reset to Baseline'}
        </button>
      </div>

      {/* Service list */}
      <section className="mb-6">
        <h3 className="text-lg font-semibold text-white mb-3">Services</h3>
        <div className="space-y-2">
          {[...current.services].sort((a, b) => a.key.localeCompare(b.key)).map((svc) => (
            <ServiceAccordion
              key={svc.key}
              team={team!}
              service={svc}
              associations={current.associations.filter((a) => a.service_key === svc.key)}
            />
          ))}
        </div>
      </section>

      {/* Add Service */}
      <section className="mb-6">
        <div className="bg-gray-900 border border-gray-800 rounded-lg">
          <button
            onClick={() => setAddOpen(!addOpen)}
            className="w-full px-4 py-3 text-left text-sm font-medium text-gray-300 hover:text-white flex items-center justify-between transition-colors"
          >
            Add Service
            <span className="text-xs text-gray-500">{addOpen ? 'collapse' : 'expand'}</span>
          </button>
          {addOpen && (
            <div className="p-4 border-t border-gray-800 space-y-2">
              <input
                type="text"
                value={newKey}
                onChange={(e) => setNewKey(e.target.value)}
                placeholder="Service key"
                className="w-full bg-gray-800 border border-gray-700 rounded px-3 py-1.5 text-sm text-gray-200"
              />
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Service name"
                className="w-full bg-gray-800 border border-gray-700 rounded px-3 py-1.5 text-sm text-gray-200"
              />
              <input
                type="text"
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                placeholder="Description (optional)"
                className="w-full bg-gray-800 border border-gray-700 rounded px-3 py-1.5 text-sm text-gray-200"
              />
              <button
                onClick={() => addServiceMutation.mutate()}
                disabled={!newKey || !newName || addServiceMutation.isPending}
                className="px-3 py-1.5 text-sm bg-blue-600 hover:bg-blue-500 text-white rounded disabled:opacity-50 transition-colors"
              >
                Add Service
              </button>
              {addServiceMutation.error && <p className="text-xs text-red-400">{addServiceMutation.error.message}</p>}
            </div>
          )}
        </div>
      </section>

      {/* Aliases */}
      <AliasesSection team={team!} aliases={current.aliases} />

      {/* Canonical Overrides */}
      <CanonicalOverridesSection team={team!} overrides={current.canonical_overrides} />

      {/* Drift Detection */}
      <section className="mb-6">
        <h3 className="text-lg font-semibold text-white mb-3">Drift Detection</h3>
        <ManifestDiff baseline={baseline} current={current} />
      </section>

      {/* Overlay Inspector */}
      <section>
        <OverlayInspector overlay={overlay} isLoading={overlayLoading} />
      </section>
    </PageShell>
  )
}
