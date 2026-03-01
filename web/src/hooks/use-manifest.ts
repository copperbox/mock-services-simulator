import { api } from '../api/client'
import { useApi } from './use-api'

export function useManifest(team: string) {
  const current = useApi(['manifest', team], () => api.getManifest(team))
  const baseline = useApi(['baseline', team], () => api.getBaseline(team))
  const overlay = useApi(['overlay', team], () => api.getOverlay(team))

  return {
    current: current.data,
    baseline: baseline.data,
    overlay: overlay.data,
    isLoading: current.isLoading || baseline.isLoading,
    error: current.error || baseline.error,
    overlayLoading: overlay.isLoading,
  }
}
