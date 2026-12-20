import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CommunityPanel } from './CommunityPanel'

const mocks = vi.hoisted(() => ({
  currentUser: { id: 'viewer-id', username: 'viewer' } as { id: string; username: string } | null,
  query: vi.fn(),
  items: [] as Array<Record<string, unknown>>,
  nextCursor: null as string | null,
  fetchNextPage: vi.fn(),
  toggleLike: vi.fn(),
  updateEntry: vi.fn(),
}))

vi.mock('@code-trainer/sdk', () => ({
  useCommunityEntries: (query: { sort?: string }) => {
    mocks.query(query)
    const items = mocks.items
    return {
      data: { pages: [{ items, nextCursor: mocks.nextCursor }] },
      isLoading: false,
      isError: false,
      hasNextPage: Boolean(mocks.nextCursor),
      isFetchingNextPage: false,
      fetchNextPage: mocks.fetchNextPage,
      refetch: vi.fn(),
    }
  },
  useCurrentUser: () => ({ data: mocks.currentUser }),
  useToggleCommunityLike: () => ({ isPending: false, isError: false, mutateAsync: mocks.toggleLike }),
  useUpdateProfile: () => ({ isPending: false, mutateAsync: vi.fn() }),
  useUpdateCommunityEntry: () => ({ isPending: false, mutateAsync: mocks.updateEntry }),
}))

function entry(id: string, matchesReference = false) {
  return {
    id,
    kind: 'CHALLENGE_SOLUTION',
    curriculumId: 'challenge-1',
    title: `Generated title ${id}`,
    hasCustomTitle: false,
    matchesReference,
    likeCount: 0,
    commentCount: 0,
    viewerHasLiked: false,
    isPublished: true,
    createdAt: '2026-12-19T12:00:00.000Z',
    author: { username: id, avatarKey: null, isOwner: false },
  }
}

function renderPanel(onSelectEntry = vi.fn()) {
  return render(
    <MemoryRouter>
      <CommunityPanel challengeId="challenge-1" onSelectEntry={onSelectEntry} />
    </MemoryRouter>,
  )
}

describe('CommunityPanel', () => {
  beforeEach(() => {
    mocks.currentUser = { id: 'viewer-id', username: 'viewer' }
    mocks.query.mockClear()
    mocks.items = [entry('distinct'), entry('reference', true)]
    mocks.nextCursor = null
    mocks.fetchNextPage.mockReset()
    mocks.toggleLike.mockReset().mockResolvedValue({})
    mocks.updateEntry.mockReset().mockResolvedValue({})
  })

  afterEach(cleanup)

  it('shows all entries in compact chronological rows and selects a solution', () => {
    const onSelectEntry = vi.fn()
    renderPanel(onSelectEntry)

    expect(screen.getByRole('link', { name: '@reference' })).toHaveAttribute('href', '/reference')
    expect(screen.getByText('Reference')).toBeVisible()
    expect(screen.getAllByLabelText('0 comments')).toHaveLength(2)
    expect(screen.getAllByText('12/19')).toHaveLength(2)
    expect(screen.queryByText('Generated title reference')).toBeNull()
    expect(screen.queryByText(/learners matched the reference solution/)).toBeNull()
    expect(screen.queryByRole('button', { name: 'View solution' })).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'View solution by @reference' }))
    expect(onSelectEntry).toHaveBeenCalledWith(mocks.items[1])
  })

  it('shows custom titles and owner actions without exposing generated titles', () => {
    const ownerEntry = entry('owner')
    ownerEntry.author = { username: 'owner', avatarKey: null, isOwner: true }
    ownerEntry.hasCustomTitle = true
    ownerEntry.title = 'Readable approach'
    mocks.items = [ownerEntry]
    renderPanel()

    expect(screen.getByText('Readable approach')).toBeVisible()
    expect(screen.getByRole('button', { name: 'Rename' })).toBeVisible()
    expect(screen.getByRole('button', { name: 'Unpublish' })).toBeVisible()
  })

  it('defaults to newest and sends each selected ordering without filtering reference matches', () => {
    renderPanel()
    const select = screen.getByRole('combobox', { name: 'Sort community solutions' })
    expect(select).toHaveValue('recent')
    expect(screen.queryByRole('button', { name: 'All' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Unique' })).toBeNull()
    for (const sort of ['recent', 'top', 'comments', 'mine']) {
      fireEvent.change(select, { target: { value: sort } })
      expect(mocks.query).toHaveBeenLastCalledWith({ kind: 'CHALLENGE_SOLUTION', curriculumId: 'challenge-1', limit: 20, sort })
      expect(screen.getByRole('button', { name: 'View solution by @reference' })).toBeVisible()
    }
  })

  it('hides Mine for guests and falls back to newest when signed out', () => {
    const view = renderPanel()
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'mine' } })
    mocks.currentUser = null
    view.rerender(<MemoryRouter><CommunityPanel challengeId="challenge-1" onSelectEntry={vi.fn()} /></MemoryRouter>)
    expect(screen.queryByRole('option', { name: 'Mine' })).toBeNull()
    expect(screen.getByRole('combobox')).toHaveValue('recent')
    expect(mocks.query).toHaveBeenLastCalledWith(expect.objectContaining({ sort: 'recent' }))
  })

  it('loads the next cursor page on request', () => {
    mocks.nextCursor = 'next-page'
    renderPanel()

    fireEvent.click(screen.getByRole('button', { name: 'Load more' }))
    expect(mocks.fetchNextPage).toHaveBeenCalledOnce()
  })
})
