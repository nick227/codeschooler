import { useInfiniteQuery, useMutation, useQuery, useQueryClient, type InfiniteData, type QueryClient, type QueryKey } from '@tanstack/react-query'
import { ApiError, getApiClient, unwrap } from '../client'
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

type EntryPage = { items: CommunityEntrySummary[]; nextCursor: string | null }
const LIST_KEYS: QueryKey[] = [['community', 'entries'], ['community', 'mine']]

/**
 * Changes one entry inside every cached river page (and its detail) without refetching:
 * invalidating an infinite list reloads every page the reader has scrolled through.
 * Returns the previous data so a failed optimistic change can be rolled back.
 */
function patchCachedEntry(queryClient: QueryClient, entryId: string, patch: (entry: CommunityEntrySummary) => Partial<CommunityEntrySummary>) {
  const previous: Array<[QueryKey, unknown]> = []
  for (const key of LIST_KEYS) {
    for (const [queryKey, data] of queryClient.getQueriesData<InfiniteData<EntryPage>>({ queryKey: key })) {
      if (!data?.pages) continue
      previous.push([queryKey, data])
      queryClient.setQueryData<InfiniteData<EntryPage>>(queryKey, {
        ...data,
        pages: data.pages.map((page) => ({
          ...page,
          items: page.items.map((entry) => entry.id === entryId ? { ...entry, ...patch(entry) } : entry),
        })),
      })
    }
  }
  const detailKey = ['community', 'entry', entryId]
  const detail = queryClient.getQueryData<CommunityEntryDetail>(detailKey)
  if (detail) {
    previous.push([detailKey, detail])
    queryClient.setQueryData<CommunityEntryDetail>(detailKey, { ...detail, ...patch(detail) } as CommunityEntryDetail)
  }
  return previous
}

function restore(queryClient: QueryClient, previous: Array<[QueryKey, unknown]> | undefined) {
  for (const [queryKey, data] of previous ?? []) queryClient.setQueryData(queryKey, data)
}

export function useCommunityEntries(query: CommunityEntryQuery, enabled = true) {
  return useInfiniteQuery({
    queryKey: ['community', 'entries', query],
    initialPageParam: undefined as string | undefined,
    enabled,
    // Refocusing the tab would refetch every loaded page; useCommunityRiverHead checks for news with one row instead.
    staleTime: 60_000,
    refetchOnWindowFocus: false,
    queryFn: async ({ pageParam }) => unwrap(await getApiClient().GET('/community/entries', {
      params: { query: { ...query, ...(pageParam ? { cursor: pageParam } : {}) } },
    })).data,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  })
}

/**
 * The newest river entry, fetched alone (limit 1) only when the reader comes back to the tab, so the page
 * can offer "New posts" without reloading the river. There is no interval: an idle tab makes no requests.
 * Seeded from the loaded river so it costs nothing on first render.
 */
export function useCommunityRiverHead(query: CommunityEntryQuery, seed: CommunityEntrySummary | undefined) {
  return useQuery({
    queryKey: ['community', 'head', query],
    enabled: Boolean(seed),
    initialData: seed,
    initialDataUpdatedAt: () => Date.now(),
    staleTime: 60_000,
    refetchOnWindowFocus: true,
    queryFn: async () => unwrap(await getApiClient().GET('/community/entries', {
      params: { query: { ...query, limit: 1 } },
    })).data.items[0] ?? null,
  })
}

/** Drops loaded river pages and fetches only the first one again: the cheap way back to the top. */
export function useRefreshCommunityEntries(query: CommunityEntryQuery) {
  const queryClient = useQueryClient()
  return () => queryClient.resetQueries({ queryKey: ['community', 'entries', query], exact: true })
}

export function useMyCommunityEntries(enabled = true) {
  return useInfiniteQuery({
    queryKey: ['community', 'mine'],
    initialPageParam: undefined as string | undefined,
    enabled,
    queryFn: async ({ pageParam }) => unwrap(await getApiClient().GET('/community/me/entries', {
      params: { query: { kind: 'CHALLENGE_SOLUTION', limit: 50, ...(pageParam ? { cursor: pageParam } : {}) } },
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
    onSuccess: (created) => {
      // Put the new post on the first page of the newest-first river lists instead of reloading them.
      for (const [queryKey, data] of queryClient.getQueriesData<InfiniteData<EntryPage>>({ queryKey: ['community', 'entries'] })) {
        const query = queryKey[2] as CommunityEntryQuery | undefined
        const first = data?.pages[0]
        if (!data || !first || !query || (!query.feed && !query.authorUsername) || (query.sort && query.sort !== 'recent')) continue
        // A wall post lives on the profile it was written on, never in the feed.
        if (query.feed && created.target) continue
        const profile = created.target?.username ?? created.author?.username
        if (query.authorUsername && query.authorUsername.toLowerCase() !== profile) continue
        if (query.kind && query.kind !== created.kind) continue
        if (query.curriculumId && query.curriculumId !== created.curriculumId) continue
        const section = (created.media ?? []).some((media) => media.type === 'youtube') ? 'media' : 'posts'
        if (query.profileSection && query.profileSection !== section) continue
        if (data.pages.some((page) => page.items.some((entry) => entry.id === created.id))) continue
        queryClient.setQueryData<InfiniteData<EntryPage>>(queryKey, {
          ...data,
          pages: [{ ...first, items: [created as CommunityEntrySummary, ...first.items] }, ...data.pages.slice(1)],
        })
      }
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
      patchCachedEntry(queryClient, variables.entryId, (entry) => ({ commentCount: Math.max(0, entry.commentCount + (1)) }))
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
      patchCachedEntry(queryClient, variables.entryId, (entry) => ({ commentCount: Math.max(0, entry.commentCount + (-1)) }))
    },
  })
}

/** Deletes a post (its author, or the owner of the profile it was written on) and drops it from every cached list. */
export function useDeleteCommunityEntry() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (entryId: string) => {
      const { response } = await getApiClient().DELETE('/community/entries/{entryId}', { params: { path: { entryId } } })
      if (!response.ok) throw new ApiError(response.status, 'The post could not be deleted.')
    },
    onSuccess: (_data, entryId) => {
      for (const key of LIST_KEYS) {
        for (const [queryKey, data] of queryClient.getQueriesData<InfiniteData<EntryPage>>({ queryKey: key })) {
          if (!data?.pages) continue
          queryClient.setQueryData<InfiniteData<EntryPage>>(queryKey, {
            ...data,
            pages: data.pages.map((page) => ({ ...page, items: page.items.filter((entry) => entry.id !== entryId) })),
          })
        }
      }
      queryClient.removeQueries({ queryKey: ['community', 'entry', entryId] })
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
    // Optimistic: the heart and count change at once; a failure puts them back.
    onMutate: async ({ entryId, liked }) => {
      await queryClient.cancelQueries({ queryKey: ['community', 'entries'] })
      return {
        previous: patchCachedEntry(queryClient, entryId, (entry) => entry.viewerHasLiked === liked ? {} : {
          viewerHasLiked: liked,
          likeCount: Math.max(0, entry.likeCount + (liked ? 1 : -1)),
        }),
      }
    },
    onError: (_error, _variables, context) => restore(queryClient, context?.previous),
    onSuccess: (state, { entryId }) => {
      patchCachedEntry(queryClient, entryId, () => ({ likeCount: state.likeCount, viewerHasLiked: state.viewerHasLiked }))
    },
  })
}

export type { CommunityCommentSummary, CommunityEntryDetail, CommunityEntryKind, CommunityEntrySummary }

/** Public rail content (featured picks); identical for every viewer. */
export function useCommunityRails() {
  return useQuery({
    queryKey: ['community', 'rails', 'public'],
    staleTime: 5 * 60_000,
    queryFn: async () => unwrap(await getApiClient().GET('/community/rails')).data,
  })
}

/** The signed-in viewer's rail: profile counts, continue items and activity from people they follow. */
export function useMyCommunityRails(enabled = true) {
  return useQuery({
    queryKey: ['community', 'rails', 'me'],
    enabled,
    staleTime: 2 * 60_000,
    refetchOnWindowFocus: false,
    queryFn: async () => unwrap(await getApiClient().GET('/community/me/rails')).data,
  })
}
