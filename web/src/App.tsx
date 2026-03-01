import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Sidebar } from './components/layout/Sidebar'
import { PageShell } from './components/layout/PageShell'
import { OverviewPage } from './components/overview/OverviewPage'
import { TeamDetailPage } from './components/team/TeamDetailPage'
import { ServiceDetailPage } from './components/service/ServiceDetailPage'
import { ManifestPage } from './components/manifest/ManifestPage'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
    },
  },
})

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <div className="flex min-h-screen bg-gray-950 text-gray-100">
          <Sidebar />
          <main className="flex-1 ml-64 p-6">
            <Routes>
              <Route path="/" element={<PageShell title="Overview"><OverviewPage /></PageShell>} />
              <Route path="/teams/:team" element={<TeamDetailPage />} />
              <Route path="/teams/:team/services/:key" element={<ServiceDetailPage />} />
              <Route path="/teams/:team/manifest" element={<ManifestPage />} />
            </Routes>
          </main>
        </div>
      </BrowserRouter>
    </QueryClientProvider>
  )
}
