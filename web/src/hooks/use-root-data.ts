import { api } from '../api/client'
import { useApi } from './use-api'

export function useRootData() {
  return useApi(['root'], api.getRootData, { staleTime: 30_000 })
}
