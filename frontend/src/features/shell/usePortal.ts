import { useQuery } from '@tanstack/react-query'
import { api } from '../../api/client'
import { ApiError } from '../../api/problems'

/** Public URL of the portal's `apps.json`; undefined (loading, failed or none configured) means no app switcher. */
export function useAppsUrl(enabled: boolean): string | undefined {
  const { data } = useQuery({
    queryKey: ['portal'],
    enabled,
    queryFn: async () => {
      const { data, error } = await api.GET('/api/v1/portal')
      if (error) throw new ApiError(error)
      return data
    },
  })
  return data?.appsUrl ?? undefined
}
