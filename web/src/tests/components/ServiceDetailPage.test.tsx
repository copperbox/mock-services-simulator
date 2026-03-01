import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ServiceDetailPage } from '../../components/service/ServiceDetailPage'
import type { RootData } from '../../types/root'
import type { DependencyStatus } from '../../types/health'

const mockRootData: RootData = {
  service: 'multi-api',
  serviceCount: 2,
  teamCount: 1,
  layers: 2,
  teams: [
    {
      team: 'platform',
      manifest: '/platform/manifest',
      manifest_drift: { baseline: '/platform/manifest/baseline', overlay: '/platform/manifest/overlay', reset: 'POST /platform/manifest/reset' },
      services: [
        { key: 'user-db', name: 'User Database', layer: 0, category: 'data', dependencies: [], routes: { check: '/platform/user-db/check', health: '/platform/user-db/health', insert_failure: '/platform/user-db/insert-failure', metrics: '/platform/user-db/metrics' } },
        { key: 'auth-svc', name: 'Auth Service', layer: 1, category: 'domain', dependencies: ['user-db'], routes: { check: '/platform/auth-svc/check', health: '/platform/auth-svc/health', insert_failure: '/platform/auth-svc/insert-failure', metrics: '/platform/auth-svc/metrics' } },
      ],
    },
  ],
}

const mockHealthData: DependencyStatus[] = [
  {
    name: 'user-db',
    description: 'Dependency on user-db',
    impact: 'user-db unavailable affects auth-svc',
    status: 'healthy',
    lastChecked: '2024-01-01T00:00:00.000Z',
    latencyMs: 12,
    errorMessage: null,
    checkDetails: { type: 'rest', method: 'GET', url: 'http://localhost:5000/platform/user-db/check' },
  },
]

vi.mock('../../hooks/use-root-data', () => ({
  useRootData: vi.fn(),
}))
vi.mock('../../hooks/use-health', () => ({
  useHealth: vi.fn(),
}))

import { useRootData } from '../../hooks/use-root-data'
import { useHealth } from '../../hooks/use-health'
const mockedUseRootData = vi.mocked(useRootData)
const mockedUseHealth = vi.mocked(useHealth)

function renderAtRoute(route: string) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[route]}>
        <Routes>
          <Route path="/teams/:team/services/:key" element={<ServiceDetailPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('ServiceDetailPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockedUseRootData.mockReturnValue({ data: mockRootData, isLoading: false, error: null } as ReturnType<typeof useRootData>)
  })

  it('renders loading health data', () => {
    mockedUseHealth.mockReturnValue({ data: undefined, isLoading: true, error: null } as ReturnType<typeof useHealth>)
    renderAtRoute('/teams/platform/services/auth-svc')
    expect(screen.getByText('Loading health data...')).toBeInTheDocument()
  })

  it('renders health statuses', () => {
    mockedUseHealth.mockReturnValue({ data: mockHealthData, isLoading: false, error: null } as ReturnType<typeof useHealth>)
    renderAtRoute('/teams/platform/services/auth-svc')
    expect(screen.getByRole('heading', { name: 'auth-svc' })).toBeInTheDocument()
    expect(screen.getByText('Dependency on user-db')).toBeInTheDocument()
    expect(screen.getByText('12ms')).toBeInTheDocument()
  })

  it('renders failure controls', () => {
    mockedUseHealth.mockReturnValue({ data: mockHealthData, isLoading: false, error: null } as ReturnType<typeof useHealth>)
    renderAtRoute('/teams/platform/services/auth-svc')
    expect(screen.getByText('Toggle Failure')).toBeInTheDocument()
    expect(screen.getByText('Cascade to dependants')).toBeInTheDocument()
  })
})
