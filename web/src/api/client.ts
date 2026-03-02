import type { RootData } from '../types/root'
import type { Manifest, ManifestOverlay, ManifestService, ManifestAssociation, ManifestAlias, ManifestCanonicalOverride } from '../types/manifest'
import type { DependencyStatus } from '../types/health'

const BASE = '/api'

async function get<T>(path: string): Promise<T> {
  const res = await fetch(`${BASE}${path}`)
  if (!res.ok) {
    throw new Error(`GET ${path} failed: ${res.status}`)
  }
  return res.json()
}

async function post<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  })
  if (!res.ok) {
    const errBody = await res.json().catch(() => null)
    throw new Error(errBody?.error ?? `POST ${path} failed: ${res.status}`)
  }
  return res.json()
}

async function del<T>(path: string): Promise<T> {
  const res = await fetch(`${BASE}${path}`, { method: 'DELETE' })
  if (!res.ok) {
    throw new Error(`DELETE ${path} failed: ${res.status}`)
  }
  return res.json()
}

export const api = {
  getRootData: () => get<RootData>('/'),
  getHealth: (team: string, key: string) => get<DependencyStatus[]>(`/${team}/${key}/health`),
  insertFailure: (team: string, key: string, cascade: boolean) =>
    get<{ service: string; failureInserted: boolean; cascade: boolean; affected: string[] }>(
      `/${team}/${key}/insert-failure${cascade ? '?cascade=true' : ''}`
    ),

  // Manifest
  getManifest: (team: string) => get<Manifest>(`/${team}/manifest`),
  getBaseline: (team: string) => get<Manifest>(`/${team}/manifest/baseline`),
  getOverlay: (team: string) => get<ManifestOverlay>(`/${team}/manifest/overlay`),
  resetManifest: (team: string) => post<{ ok: boolean }>(`/${team}/manifest/reset`),

  // Drift mutations
  overrideField: (team: string, key: string, field: string, value: unknown) =>
    post<{ ok: boolean }>(`/${team}/manifest/services/${key}/override`, { field, value }),
  removeService: (team: string, key: string) =>
    del<{ ok: boolean }>(`/${team}/manifest/services/${key}`),
  addService: (team: string, service: Partial<ManifestService> & { key: string; name: string }) =>
    post<{ ok: boolean }>(`/${team}/manifest/services`, service),
  removeAssociation: (team: string, serviceKey: string, linkedTeam: string, linkedKey: string) =>
    del<{ ok: boolean }>(`/${team}/manifest/associations/${serviceKey}/${linkedTeam}/${linkedKey}`),
  addAssociation: (team: string, association: ManifestAssociation) =>
    post<{ ok: boolean }>(`/${team}/manifest/associations`, association),
  removeAlias: (team: string, alias: string) =>
    del<{ ok: boolean }>(`/${team}/manifest/aliases/${alias}`),
  addAlias: (team: string, alias: ManifestAlias) =>
    post<{ ok: boolean }>(`/${team}/manifest/aliases`, alias),
  removeCanonicalOverride: (team: string, canonicalName: string) =>
    del<{ ok: boolean }>(`/${team}/manifest/canonical-overrides/${canonicalName}`),
  addCanonicalOverride: (team: string, override: ManifestCanonicalOverride) =>
    post<{ ok: boolean }>(`/${team}/manifest/canonical-overrides`, override),
}
