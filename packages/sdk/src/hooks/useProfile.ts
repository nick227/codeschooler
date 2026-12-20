import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { getApiClient, unwrap } from '../client'
import type { components } from '../generated/types'

type ProfileUpdateInput = components['schemas']['ProfileUpdateInput']

export function useUserProfile(username: string | undefined) {
  return useQuery({
    queryKey: ['profile', username?.toLowerCase()],
    enabled: Boolean(username),
    retry: false,
    queryFn: async () =>
      unwrap(await getApiClient().GET('/users/{username}', { params: { path: { username: username! } } })).data,
  })
}

export function useUpdateProfile() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (body: ProfileUpdateInput) => unwrap(await getApiClient().PATCH('/me/profile', { body })).data,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['me'] })
      void queryClient.invalidateQueries({ queryKey: ['profile'] })
      void queryClient.invalidateQueries({ queryKey: ['community'] })
    },
  })
}

/** Availability of a candidate username; only runs when `candidate` is set (debounce at the call site). */
export function useUsernameAvailability(candidate: string | undefined) {
  return useQuery({
    queryKey: ['username-available', candidate],
    enabled: Boolean(candidate),
    retry: false,
    staleTime: 10_000,
    queryFn: async () =>
      unwrap(await getApiClient().GET('/usernames/available', { params: { query: { username: candidate! } } })).data,
  })
}
