import { focusManager, QueryClient, QueryClientProvider, type InfiniteData } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApiClient, useCommunityRiverHead, useCreateCommunityPost, useToggleCommunityLike } from '@code-trainer/sdk'

type Page = { items: Array<Record<string, unknown>>; nextCursor: string | null }
const key = ['community', 'entries', { feed: true, sort: 'recent', limit: 20 }]
const entry = (id: string, extra: Record<string, unknown> = {}) => ({ id, kind: 'POST', likeCount: 2, viewerHasLiked: false, commentCount: 0, ...extra })

function setup() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } })
  client.setQueryData<InfiniteData<Page>>(key, {
    pages: [{ items: [entry('a'), entry('b')], nextCursor: 'c1' }, { items: [entry('c'), entry('d')], nextCursor: null }],
    pageParams: [undefined, 'c1'],
  })
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>
  const items = () => client.getQueryData<InfiniteData<Page>>(key)!.pages.flatMap((page) => page.items)
  return { client, wrapper, items }
}

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

describe('river cache updates', () => {
  let fetchMock: ReturnType<typeof vi.fn>
  beforeEach(() => {
    fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    createApiClient({ baseUrl: 'http://api.test' })
  })
  afterEach(() => { vi.unstubAllGlobals() })

  it('updates a like in place on every loaded page without refetching the river', async () => {
    let respond: (response: Response) => void = () => {}
    fetchMock.mockImplementation(() => new Promise<Response>((resolve) => { respond = resolve }))
    const { wrapper, items } = setup()
    const { result } = renderHook(() => useToggleCommunityLike(), { wrapper })

    act(() => { result.current.mutate({ entryId: 'c', liked: true }) })
    // Before the server answers, the heart and count have already changed.
    await waitFor(() => expect(items().find((item) => item.id === 'c')).toMatchObject({ viewerHasLiked: true, likeCount: 3 }))
    await waitFor(() => expect(fetchMock).toHaveBeenCalled())
    respond(json(200, { data: { likeCount: 7, viewerHasLiked: true } }))
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(items().find((item) => item.id === 'c')).toMatchObject({ viewerHasLiked: true, likeCount: 7 })
    expect(items().map((item) => item.id)).toEqual(['a', 'b', 'c', 'd'])
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('puts the like back when the request fails', async () => {
    fetchMock.mockResolvedValue(json(500, { error: { message: 'nope' } }))
    const { wrapper, items } = setup()
    const { result } = renderHook(() => useToggleCommunityLike(), { wrapper })
    act(() => { result.current.mutate({ entryId: 'a', liked: true }) })
    await waitFor(() => expect(result.current.isError).toBe(true))
    expect(items().find((item) => item.id === 'a')).toMatchObject({ viewerHasLiked: false, likeCount: 2 })
  })

  it('puts a new post on the first page instead of reloading the river', async () => {
    fetchMock.mockResolvedValue(json(201, { data: entry('new', { body: 'Hello' }) }))
    const { wrapper, items } = setup()
    const { result } = renderHook(() => useCreateCommunityPost(), { wrapper })
    await act(async () => { await result.current.mutateAsync({ body: 'Hello' }) })
    expect(items().map((item) => item.id)).toEqual(['new', 'a', 'b', 'c', 'd'])
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
  it('inserts a new video only into its author media section', async () => {
    fetchMock.mockResolvedValue(json(201, { data: entry('new', { author: { username: 'maya' }, media: [{ type: 'youtube', url: 'https://youtu.be/abcdefghijk' }] }) }))
    const { client, wrapper } = setup()
    const keys = [
      ['community', 'entries', { authorUsername: 'maya', profileSection: 'media' }],
      ['community', 'entries', { authorUsername: 'maya', profileSection: 'posts' }],
      ['community', 'entries', { authorUsername: 'sam', profileSection: 'media' }],
    ]
    for (const queryKey of keys) client.setQueryData(queryKey, { pages: [{ items: [], nextCursor: null }], pageParams: [undefined] })
    const { result } = renderHook(() => useCreateCommunityPost(), { wrapper })
    await act(async () => { await result.current.mutateAsync({ body: 'Video', media: [{ type: 'youtube', url: 'https://youtu.be/abcdefghijk' }] }) })
    expect(keys.map(queryKey => client.getQueryData<InfiniteData<Page>>(queryKey)!.pages[0]!.items.length)).toEqual([1, 0, 0])
  })

})

describe('river freshness check', () => {
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })

  it('makes no requests while the tab sits idle, and one when the reader comes back', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const fetchMock = vi.fn().mockResolvedValue(json(200, { data: { items: [entry('newer')], nextCursor: null } }))
    vi.stubGlobal('fetch', fetchMock)
    createApiClient({ baseUrl: 'http://api.test' })
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>
    const { result } = renderHook(() => useCommunityRiverHead({ feed: true, sort: 'recent', limit: 20 }, entry('a') as never), { wrapper })

    await act(async () => { await vi.advanceTimersByTimeAsync(30 * 60_000) })
    expect(fetchMock).not.toHaveBeenCalled()

    act(() => { focusManager.setFocused(false); focusManager.setFocused(true) })
    await waitFor(() => expect(result.current.data?.id).toBe('newer'))
    expect(fetchMock).toHaveBeenCalledTimes(1)
    focusManager.setFocused(undefined)
  })
})
