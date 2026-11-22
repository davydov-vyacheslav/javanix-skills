import { useQuery } from '@tanstack/react-query'
import { api } from '../../api/client'
import { ApiError } from '../../api/problems'

export const ME_KEY = ['me'] as const

/** The signed-in user, or null when the session is missing (401). */
export function useMe() {
  return useQuery({
    queryKey: ME_KEY,
    queryFn: async () => {
      const { data, error, response } = await api.GET('/api/v1/me')
      if (response.status === 401) return null
      if (error) throw new ApiError(error)
      return data
    },
  })
}
