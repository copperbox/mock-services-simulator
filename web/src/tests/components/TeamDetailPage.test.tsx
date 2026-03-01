import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { TeamDetailPage } from '../../components/team/TeamDetailPage'
import type { RootData } from '../../types/root'

const mockRootData: RootData = {
  service: 'multi-api',
  serviceCount: 3,
  teamCount: 1,
  layers: 3,
  teams: [
    {
      team: 'platform',
      manifest: '/platform/manifest',
      manifest_drift: { baseline: '/platform/manifest/baseline', overlay: '/platform/manifest/overlay', reset: 'POST /platform/manifest/reset' },
      services: [
        { key: 'user-db', name: 'User Database', layer: 0, category: 'data', dependencies: [], routes: { check: '/platform/user-db/check', health: '/platform/user-db/health', insert_failure: '/platform/user-db/insert-failure', metrics: '/platform/user-db/metrics' } },
        { key: 'auth-svc', name: 'Auth Service', layer: 1, category: 'domain', dependencies: ['user-db'], routes: { check: '/platform/auth-svc/check', health: '/platform/auth-svc/health', insert_failure: '/platform/auth-svc/insert-failure', metrics: '/platform/auth-svc/metrics' } },
        { key: 'user-api', name: 'User API', layer: 2, category: 'api', dependencies: ['auth-svc'], routes: { check: '/platform/user-api/check', health: '/platform/user-api/health', insert_failure: '/platform/user-api/insert-failure', metrics: '/platform/user-api/metrics' } },
      ],
    },
  ],
}

vi.mock('../../hooks/use-root-data', () => ({
  useRootData: vi.fn(),
}))

import { useRootData } from '../../hooks/use-root-data'
const mockedUseRootData = vi.mocked(useRootData)

function renderAtRoute(route: string) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[route]}>
        <Routes>
          <Route path="/teams/:team" element={<TeamDetailPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('TeamDetailPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders loading state', () => {
    mockedUseRootData.mockReturnValue({ data: undefined, isLoading: true, error: null } as ReturnType<typeof useRootData>)
    renderAtRoute('/teams/platform')
    expect(screen.getByRole('heading', { name: 'Loading...' })).toBeInTheDocument()
  })

  it('renders team not found', () => {
    mockedUseRootData.mockReturnValue({ data: mockRootData, isLoading: false, error: null } as ReturnType<typeof useRootData>)
    renderAtRoute('/teams/nonexistent')
    expect(screen.getByRole('heading', { name: 'Not Found' })).toBeInTheDocument()
  })

  it('renders services table and graph', () => {
    mockedUseRootData.mockReturnValue({ data: mockRootData, isLoading: false, error: null } as ReturnType<typeof useRootData>)
    renderAtRoute('/teams/platform')
    expect(screen.getByRole('heading', { name: 'platform' })).toBeInTheDocument()
    expect(screen.getByText('3 services')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /user-db/i })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /auth-svc/i })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /user-api/i })).toBeInTheDocument()
  })

  it('shows dependency graph section', () => {
    mockedUseRootData.mockReturnValue({ data: mockRootData, isLoading: false, error: null } as ReturnType<typeof useRootData>)
    renderAtRoute('/teams/platform')
    expect(screen.getByText('Dependency Graph')).toBeInTheDocument()
  })
})
