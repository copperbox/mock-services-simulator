import { Link, useLocation } from 'react-router-dom'
import { useRootData } from '../../hooks/use-root-data'
import { cn } from '../../lib/cn'

export function Sidebar() {
  const { data } = useRootData()
  const location = useLocation()

  return (
    <aside className="fixed top-0 left-0 h-screen w-64 bg-gray-900 border-r border-gray-800 flex flex-col">
      <Link to="/" className="block px-5 py-4 border-b border-gray-800">
        <h1 className="text-lg font-semibold text-white">multi-api</h1>
        <p className="text-xs text-gray-400">service dashboard</p>
      </Link>

      <nav className="flex-1 overflow-y-auto py-3">
        <Link
          to="/"
          className={cn(
            'block px-5 py-2 text-sm hover:bg-gray-800 transition-colors',
            location.pathname === '/' ? 'text-white bg-gray-800' : 'text-gray-400',
          )}
        >
          Overview
        </Link>

        {data?.teams.map((t) => (
          <div key={t.team} className="mt-3">
            <Link
              to={`/teams/${t.team}`}
              className={cn(
                'block px-5 py-1.5 text-sm font-medium hover:bg-gray-800 transition-colors',
                location.pathname.startsWith(`/teams/${t.team}`)
                  ? 'text-white bg-gray-800'
                  : 'text-gray-300',
              )}
            >
              {t.team}
            </Link>
            <div className="ml-4">
              {t.services.map((s) => (
                <Link
                  key={s.key}
                  to={`/teams/${t.team}/services/${s.key}`}
                  className={cn(
                    'block px-5 py-1 text-xs hover:bg-gray-800 transition-colors truncate',
                    location.pathname === `/teams/${t.team}/services/${s.key}`
                      ? 'text-white bg-gray-800'
                      : 'text-gray-500',
                  )}
                >
                  {s.key}
                </Link>
              ))}
              <Link
                to={`/teams/${t.team}/manifest`}
                className={cn(
                  'block px-5 py-1 text-xs hover:bg-gray-800 transition-colors',
                  location.pathname === `/teams/${t.team}/manifest`
                    ? 'text-white bg-gray-800'
                    : 'text-gray-500',
                )}
              >
                manifest
              </Link>
            </div>
          </div>
        ))}
      </nav>

      {data && (
        <div className="px-5 py-3 border-t border-gray-800 text-xs text-gray-500">
          {data.serviceCount} services / {data.teamCount} teams
        </div>
      )}
    </aside>
  )
}
