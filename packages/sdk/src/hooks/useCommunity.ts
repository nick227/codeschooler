import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { getApiClient, unwrap } from '../client'
import type { components } from '../generated/types'

type CommunityEntryKind = components['schemas']['CommunityEntryKind']
type CommunityEntrySummary = components['schemas']['CommunityEntrySummary']
type CommunityEntryDetail = components['schemas']['CommunityEntryDetail']
type CommunityEntryUpdateInput = components['schemas']['CommunityEntryUpdateInput']
type CommunityPostInput = components['schemas']['CommunityPostInput']
type CommunityCommentSummary = components['schemas']['CommunityCommentSummary']
type CommunityCommentInput = components['schemas']['CommunityCommentInput']

export interface CommunityEntryQuery {
  authorUsername?: string
  profileSection?: 'media' | 'created' | 'posts'
  kind?: CommunityEntryKind
  curriculumId?: string
  matchesReference?: boolean
  feed?: boolean
  sort?: 'recent' | 'top' | 'comments' | 'mine'
  limit?: number
}

export function useCommunityEntries(query: CommunityEntryQuery, enabled = true) {
  return useInfiniteQuery({
    queryKey: ['community', 'entries', query],
    initialPageParam: undefined as string | undefined,
    enabled,
    queryFn: async ({ pageParam }) => unwrap(await getApiClient().GET('/community/entries', {
      params: { query: { ...query, ...(pageParam ? { cursor: pageParam } : {}) } },
    })).data,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  })
}

export function useMyCommunityEntries(enabled = true, kind: 'CHALLENGE_SOLUTION' | 'PROJECT_SOLUTION' = 'CHALLENGE_SOLUTION') {
  return useInfiniteQuery({
    queryKey: ['community', 'mine', kind],
    initialPageParam: undefined as string | undefined,
    enabled,
    queryFn: async ({ pageParam }) => unwrap(await getApiClient().GET('/community/me/entries', {
      params: { query: { kind, limit: 50, ...(pageParam ? { cursor: pageParam } : {}) } },
    })).data,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  })
}

export function useCommunityEntry(entryId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: ['community', 'entry', entryId],
    enabled: Boolean(entryId) && enabled,
    queryFn: async () =>
      unwrap(await getApiClient().GET('/community/entries/{entryId}', { params: { path: { entryId: entryId! } } })).data,
  })
}

export function useCreateCommunityPost() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (body: CommunityPostInput) =>
      unwrap(await getApiClient().POST('/community/entries', { body })).data,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['community', 'entries'] })
    },
  })
}

export function useCommunityComments(entryId: string | undefined, enabled = true) {
  return useInfiniteQuery({
    queryKey: ['community', 'comments', entryId],
    initialPageParam: undefined as string | undefined,
    enabled: Boolean(entryId) && enabled,
    queryFn: async ({ pageParam }) => unwrap(await getApiClient().GET('/community/entries/{entryId}/comments', {
      params: {
        path: { entryId: entryId! },
        query: { limit: 20, ...(pageParam ? { cursor: pageParam } : {}) },
      },
    })).data,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  })
}

export function useCreateCommunityComment() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ entryId, body }: { entryId: string; body: CommunityCommentInput }) =>
      unwrap(await getApiClient().POST('/community/entries/{entryId}/comments', {
        params: { path: { entryId } },
        body,
      })).data,
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: ['community', 'comments', variables.entryId] })
      void queryClient.invalidateQueries({ queryKey: ['community', 'entry', variables.entryId] })
      void queryClient.invalidateQueries({ queryKey: ['community', 'entries'] })
    },
  })
}

export function useDeleteCommunityComment() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ entryId, commentId }: { entryId: string; commentId: string }) =>
      unwrap(await getApiClient().DELETE('/community/entries/{entryId}/comments/{commentId}', {
        params: { path: { entryId, commentId } },
      })).data,
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: ['community', 'comments', variables.entryId] })
      void queryClient.invalidateQueries({ queryKey: ['community', 'entry', variables.entryId] })
      void queryClient.invalidateQueries({ queryKey: ['community', 'entries'] })
    },
  })
}

export function useUpdateCommunityEntry() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ entryId, body }: { entryId: string; body: CommunityEntryUpdateInput }) =>
      unwrap(await getApiClient().PATCH('/community/entries/{entryId}', { params: { path: { entryId } }, body })).data,
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: ['community'] })
      void queryClient.invalidateQueries({ queryKey: ['profile'] })
      void queryClient.invalidateQueries({ queryKey: ['community', 'entry', variables.entryId] })
    },
  })
}

export function useToggleCommunityLike() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ entryId, liked }: { entryId: string; liked: boolean }) => {
      const path = '/community/entries/{entryId}/like'
      const params = { path: { entryId } }
      return liked
        ? unwrap(await getApiClient().POST(path, { params })).data
        : unwrap(await getApiClient().DELETE(path, { params })).data
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['community', 'entries'] })
      void queryClient.invalidateQueries({ queryKey: ['community', 'mine'] })
      void queryClient.invalidateQueries({ queryKey: ['community', 'entry'] })
    },
  })
}

export type { CommunityCommentSummary, CommunityEntryDetail, CommunityEntryKind, CommunityEntrySummary }
