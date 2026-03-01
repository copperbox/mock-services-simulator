import { useQuery, type UseQueryOptions } from '@tanstack/react-query'

export function useApi<T>(
  queryKey: unknown[],
  fetcher: () => Promise<T>,
  options?: Omit<UseQueryOptions<T, Error>, 'queryKey' | 'queryFn'>,
) {
  return useQuery<T, Error>({
    queryKey,
    queryFn: fetcher,
    ...options,
  })
}
