import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ManifestPage } from '../../components/manifest/ManifestPage'
import type { Manifest, ManifestOverlay } from '../../types/manifest'

const mockManifest: Manifest = {
  version: 1,
  services: [
    { key: 'user-db', name: 'User Database', health_endpoint: 'http://localhost:5000/platform/user-db/health', description: 'Stores user data', metrics_endpoint: 'http://localhost:5000/platform/user-db/metrics', poll_interval_ms: 15000 },
    { key: 'auth-svc', name: 'Auth Service', health_endpoint: 'http://localhost:5000/platform/auth-svc/health', description: 'Handles auth', metrics_endpoint: 'http://localhost:5000/platform/auth-svc/metrics', poll_interval_ms: 15000 },
  ],
  associations: [
    { service_key: 'auth-svc', dependency_name: 'user-db', linked_service_key: 'platform/user-db', association_type: 'database' },
  ],
  aliases: [
    { alias: 'user', canonical_name: 'user-db' },
  ],
  canonical_overrides: [
    { canonical_name: 'user-db', contact: { team: 'platform' }, impact: 'Critical data store' },
  ],
}

const mockOverlay: ManifestOverlay = {
  removedServices: [],
  addedServices: [],
  fieldOverrides: {},
  removedAssociations: [],
  addedAssociations: [],
  removedAliases: [],
  addedAliases: [],
  removedCanonicalOverrides: [],
  addedCanonicalOverrides: [],
}

vi.mock('../../hooks/use-manifest', () => ({
  useManifest: vi.fn(),
}))

import { useManifest } from '../../hooks/use-manifest'
const mockedUseManifest = vi.mocked(useManifest)

function renderAtRoute(route: string) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[route]}>
        <Routes>
          <Route path="/teams/:team/manifest" element={<ManifestPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('ManifestPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders loading state', () => {
    mockedUseManifest.mockReturnValue({ current: undefined, baseline: undefined, overlay: undefined, isLoading: true, error: null, overlayLoading: true })
    renderAtRoute('/teams/platform/manifest')
    expect(screen.getByText('Loading manifest...')).toBeInTheDocument()
  })

  it('renders service keys in accordion list', () => {
    mockedUseManifest.mockReturnValue({ current: mockManifest, baseline: mockManifest, overlay: mockOverlay, isLoading: false, error: null, overlayLoading: false })
    renderAtRoute('/teams/platform/manifest')
    expect(screen.getByText('platform manifest')).toBeInTheDocument()
    expect(screen.getAllByText('user-db').length).toBeGreaterThan(0)
    expect(screen.getAllByText('auth-svc').length).toBeGreaterThan(0)
  })

  it('shows no drift when baseline matches current', () => {
    mockedUseManifest.mockReturnValue({ current: mockManifest, baseline: mockManifest, overlay: mockOverlay, isLoading: false, error: null, overlayLoading: false })
    renderAtRoute('/teams/platform/manifest')
    expect(screen.getByText('No drift detected. Manifest matches baseline.')).toBeInTheDocument()
  })

  it('shows reset button', () => {
    mockedUseManifest.mockReturnValue({ current: mockManifest, baseline: mockManifest, overlay: mockOverlay, isLoading: false, error: null, overlayLoading: false })
    renderAtRoute('/teams/platform/manifest')
    expect(screen.getByText('Reset to Baseline')).toBeInTheDocument()
  })

  it('shows add service section', () => {
    mockedUseManifest.mockReturnValue({ current: mockManifest, baseline: mockManifest, overlay: mockOverlay, isLoading: false, error: null, overlayLoading: false })
    renderAtRoute('/teams/platform/manifest')
    expect(screen.getByText('Add Service')).toBeInTheDocument()
  })

  it('shows aliases section with entries', () => {
    mockedUseManifest.mockReturnValue({ current: mockManifest, baseline: mockManifest, overlay: mockOverlay, isLoading: false, error: null, overlayLoading: false })
    renderAtRoute('/teams/platform/manifest')
    expect(screen.getByText('Aliases')).toBeInTheDocument()
    expect(screen.getByText('user')).toBeInTheDocument()
  })

  it('shows canonical overrides section', () => {
    mockedUseManifest.mockReturnValue({ current: mockManifest, baseline: mockManifest, overlay: mockOverlay, isLoading: false, error: null, overlayLoading: false })
    renderAtRoute('/teams/platform/manifest')
    expect(screen.getByText('Canonical Overrides')).toBeInTheDocument()
  })

  it('detects drift when baseline differs from current', () => {
    const drifted: Manifest = {
      ...mockManifest,
      services: [
        ...mockManifest.services,
        { key: 'new-svc', name: 'New Service', health_endpoint: '', description: 'Added', metrics_endpoint: '', poll_interval_ms: 15000 },
      ],
    }
    mockedUseManifest.mockReturnValue({ current: drifted, baseline: mockManifest, overlay: mockOverlay, isLoading: false, error: null, overlayLoading: false })
    renderAtRoute('/teams/platform/manifest')
    expect(screen.queryByText('No drift detected. Manifest matches baseline.')).not.toBeInTheDocument()
  })
})
