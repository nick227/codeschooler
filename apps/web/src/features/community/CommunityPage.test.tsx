import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CommunityPage } from './CommunityPage'

const mocks = vi.hoisted(() => ({
  items: [] as Array<Record<string, unknown>>,
  queries: [] as Array<Record<string, unknown>>,
  createPost: vi.fn(),
}))

vi.mock('@code-trainer/sdk', () => ({
  useCommunityEntries: (query: Record<string, unknown>) => {
    mocks.queries.push(query)
    return {
      data: { pages: [{ items: mocks.items, nextCursor: null }] },
      isLoading: false,
      isError: false,
      hasNextPage: false,
      isFetchingNextPage: false,
      fetchNextPage: vi.fn(),
      refetch: vi.fn(),
    }
  },
  useCreateCommunityPost: () => ({ isPending: false, mutateAsync: mocks.createPost }),
  useCurrentUser: () => ({ data: { id: 'viewer', username: 'learner' } }),
  useCommunityEntry: () => ({ data: undefined, isLoading: false, isError: false }),
  useCommunityComments: () => ({ data: { pages: [{ items: [] }] }, isLoading: false, isError: false, hasNextPage: false, isFetchingNextPage: false, fetchNextPage: vi.fn() }),
  useCreateCommunityComment: () => ({ isPending: false, mutateAsync: vi.fn() }),
  useDeleteCommunityComment: () => ({ isPending: false, mutateAsync: vi.fn() }),
  useToggleCommunityLike: () => ({ isPending: false, mutateAsync: vi.fn() }),
  useUpdateCommunityEntry: () => ({ isPending: false, mutateAsync: vi.fn() }),
}))

describe('CommunityPage', () => {
  beforeEach(() => {
    mocks.items = []
    mocks.queries = []
    mocks.createPost.mockReset().mockResolvedValue({})
  })

  afterEach(cleanup)

  it('loads the feed in river mode and switches between newest and most liked', () => {
    render(<MemoryRouter><CommunityPage /></MemoryRouter>)

    expect(mocks.queries.at(-1)).toMatchObject({ feed: true, sort: 'recent', limit: 20 })
    fireEvent.click(screen.getByRole('button', { name: 'Most liked' }))
    expect(mocks.queries.at(-1)).toMatchObject({ feed: true, sort: 'top', limit: 20 })
  })

  it('publishes a titled native note without leaving the feed', async () => {
    render(<MemoryRouter><CommunityPage /></MemoryRouter>)
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'A better debugging path' } })
    fireEvent.change(screen.getByLabelText('Your note'), { target: { value: 'Start by checking the event target.' } })
    fireEvent.click(screen.getByRole('button', { name: 'Publish note' }))

    expect(mocks.createPost).toHaveBeenCalledWith({
      title: 'A better debugging path',
      body: 'Start by checking the event target.',
    })
    expect(await screen.findByRole('status')).toHaveTextContent('Your note is in the river.')
  })
})
