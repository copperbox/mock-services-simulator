import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { OverviewPage } from '../../components/overview/OverviewPage'
import type { RootData } from '../../types/root'

const mockRootData: RootData = {
  service: 'multi-api',
  serviceCount: 4,
  teamCount: 2,
  layers: 3,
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
    {
      team: 'commerce',
      manifest: '/commerce/manifest',
      manifest_drift: { baseline: '/commerce/manifest/baseline', overlay: '/commerce/manifest/overlay', reset: 'POST /commerce/manifest/reset' },
      services: [
        { key: 'product-db', name: 'Product Database', layer: 0, category: 'data', dependencies: [], routes: { check: '/commerce/product-db/check', health: '/commerce/product-db/health', insert_failure: '/commerce/product-db/insert-failure', metrics: '/commerce/product-db/metrics' } },
        { key: 'user-api', name: 'User API', layer: 2, category: 'api', dependencies: ['auth-svc'], routes: { check: '/commerce/user-api/check', health: '/commerce/user-api/health', insert_failure: '/commerce/user-api/insert-failure', metrics: '/commerce/user-api/metrics' } },
      ],
    },
  ],
}

vi.mock('../../hooks/use-root-data', () => ({
  useRootData: vi.fn(),
}))

import { useRootData } from '../../hooks/use-root-data'
const mockedUseRootData = vi.mocked(useRootData)

function renderWithProviders(ui: React.ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('OverviewPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders loading state', () => {
    mockedUseRootData.mockReturnValue({ data: undefined, isLoading: true, error: null } as ReturnType<typeof useRootData>)
    renderWithProviders(<OverviewPage />)
    expect(screen.getByText('Loading...')).toBeInTheDocument()
  })

  it('renders error state', () => {
    mockedUseRootData.mockReturnValue({ data: undefined, isLoading: false, error: new Error('Network fail') } as ReturnType<typeof useRootData>)
    renderWithProviders(<OverviewPage />)
    expect(screen.getByText('Error: Network fail')).toBeInTheDocument()
  })

  it('renders stats and team cards', () => {
    mockedUseRootData.mockReturnValue({ data: mockRootData, isLoading: false, error: null } as ReturnType<typeof useRootData>)
    renderWithProviders(<OverviewPage />)
    expect(screen.getByText('4')).toBeInTheDocument()
    expect(screen.getByText('2')).toBeInTheDocument()
    expect(screen.getByText('3')).toBeInTheDocument()
    expect(screen.getByText('platform')).toBeInTheDocument()
    expect(screen.getByText('commerce')).toBeInTheDocument()
  })

  it('shows service counts on team cards', () => {
    mockedUseRootData.mockReturnValue({ data: mockRootData, isLoading: false, error: null } as ReturnType<typeof useRootData>)
    renderWithProviders(<OverviewPage />)
    const serviceCounts = screen.getAllByText('2 services')
    expect(serviceCounts.length).toBe(2)
  })
})
