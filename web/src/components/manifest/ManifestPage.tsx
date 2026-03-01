import { useParams } from 'react-router-dom'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useManifest } from '../../hooks/use-manifest'
import { api } from '../../api/client'
import { PageShell } from '../layout/PageShell'
import { ManifestViewer } from './ManifestViewer'
import { ManifestDiff } from './ManifestDiff'
import { DriftControls } from './DriftControls'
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

      <section className="mb-6">
        <h3 className="text-lg font-semibold text-white mb-3">Current Manifest</h3>
        <ManifestViewer manifest={current} team={team!} />
      </section>

      <section className="mb-6">
        <h3 className="text-lg font-semibold text-white mb-3">Drift Detection</h3>
        <ManifestDiff baseline={baseline} current={current} />
      </section>

      <section className="mb-6">
        <DriftControls team={team!} manifest={current} />
      </section>

      <section>
        <OverlayInspector overlay={overlay} isLoading={overlayLoading} />
      </section>
    </PageShell>
  )
}
