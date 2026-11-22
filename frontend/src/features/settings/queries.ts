import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../../api/client'
import { ApiError } from '../../api/problems'
import type { components } from '../../api/schema'

export type UserSettings = components['schemas']['UserSettings']
export type UpdateSettings = components['schemas']['UpdateSettingsRequest']

export const SETTINGS_KEY = ['settings'] as const
export const INFO_KEY = ['info'] as const

export function useSettings(enabled: boolean) {
  return useQuery({
    queryKey: SETTINGS_KEY,
    enabled,
    queryFn: async () => {
      const { data, error } = await api.GET('/api/v1/settings')
      if (error) throw new ApiError(error)
      return data
    },
  })
}

/** PATCH /settings, applied optimistically so a language switch is instant; rolled back on failure. */
export function useUpdateSettings() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (patch: UpdateSettings) => {
      const { data, error } = await api.PATCH('/api/v1/settings', { body: patch })
      if (error) throw new ApiError(error)
      return data
    },
    onMutate: async (patch) => {
      await qc.cancelQueries({ queryKey: SETTINGS_KEY })
      const previous = qc.getQueryData<UserSettings>(SETTINGS_KEY)
      if (previous) qc.setQueryData<UserSettings>(SETTINGS_KEY, { ...previous, ...patch })
      return { previous }
    },
    onError: (_error, _patch, context) => {
      if (context?.previous) qc.setQueryData(SETTINGS_KEY, context.previous)
    },
    onSuccess: (data) => qc.setQueryData(SETTINGS_KEY, data),
  })
}

export function useServerInfo() {
  return useQuery({
    queryKey: INFO_KEY,
    queryFn: async () => {
      const { data, error } = await api.GET('/api/v1/info')
      if (error) throw new ApiError(error)
      return data
    },
  })
}
