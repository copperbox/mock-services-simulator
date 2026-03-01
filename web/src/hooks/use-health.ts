import { api } from '../api/client'
import { useApi } from './use-api'

export function useHealth(team: string, key: string) {
  return useApi(
    ['health', team, key],
    () => api.getHealth(team, key),
    { refetchInterval: 15_000 },
  )
}
