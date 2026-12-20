import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CommunityPage } from './CommunityPage'

const mocks = vi.hoisted(() => ({
  items: [] as Array<Record<string, unknown>>,
  queries: [] as Array<Record<string, unknown>>,
  createPost: vi.fn(),
  detail: undefined as Record<string, unknown> | undefined,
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
  useCurrentUser: () => ({ data: { id: 'viewer', username: 'learner', displayName: 'Learner', avatarKey: null } }),
  useCommunityEntry: () => ({ data: mocks.detail, isLoading: false, isError: false }),
  useCommunityComments: () => ({ data: { pages: [{ items: [] }] }, isLoading: false, isError: false, hasNextPage: false, isFetchingNextPage: false, fetchNextPage: vi.fn() }),
  useCreateCommunityComment: () => ({ isPending: false, mutateAsync: vi.fn() }),
  useDeleteCommunityComment: () => ({ isPending: false, mutateAsync: vi.fn() }),
  useToggleCommunityLike: () => ({ isPending: false, mutateAsync: vi.fn() }),
  useUpdateCommunityEntry: () => ({ isPending: false, mutateAsync: vi.fn() }),
}))

const base = {
  curriculumId: null,
  title: null,
  body: null,
  hasCustomTitle: false,
  matchesReference: false,
  likeCount: 0,
  commentCount: 0,
  viewerHasLiked: false,
  isPublished: true,
  createdAt: new Date().toISOString(),
  activityAt: new Date().toISOString(),
  media: [],
  link: null,
  activity: null,
}

describe('CommunityPage', () => {
  beforeEach(() => {
    mocks.items = []
    mocks.queries = []
    mocks.createPost.mockReset().mockResolvedValue({})
    mocks.detail = undefined
  })

  it('names unnamed rollups as devs and marks the subject kind with a tile', () => {
    mocks.items = [{
      ...base,
      id: 'activity-2',
      kind: 'ACTIVITY',
      author: null,
      activity: {
        event: 'project_completed',
        count: 4,
        actors: [],
        subject: { kind: 'project', id: 'kv', title: 'Mini KV Store', href: '/projects/v2/kv' },
      },
    }]
    const { container } = render(<MemoryRouter><CommunityPage /></MemoryRouter>)
    expect(screen.getByRole('article', { name: 'Community activity' })).toHaveTextContent('4 devs shipped Mini KV Store')
    expect(container.querySelector('.river-kind--project')).not.toBeNull()
  })

  it('previews shared code and keeps owner actions behind the overflow menu', () => {
    mocks.detail = { snapshot: { source: Array.from({ length: 12 }, (_, index) => `const line${index} = ${index}`).join('\n') } }
    mocks.items = [{
      ...base,
      id: 'solution-1',
      kind: 'CHALLENGE_SOLUTION',
      title: 'A tidy reducer',
      hasCustomTitle: true,
      author: { username: 'me', avatarKey: null, isOwner: true },
      link: { kind: 'challenge', id: 'say-hello', title: 'Say Hello', href: '/learn/js/basics/say-hello' },
    }]
    const { container } = render(<MemoryRouter><CommunityPage /></MemoryRouter>)

    expect(container.querySelector('.river-code')?.textContent).toContain('const line7 = 7')
    expect(container.querySelector('.river-code')?.textContent).not.toContain('line8')
    expect(screen.queryByRole('button', { name: 'Unpublish' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'More actions' }))
    expect(screen.getByRole('button', { name: 'Unpublish' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'View code →' }))
    expect(container.querySelector('.river-code')?.textContent).toContain('const line11 = 11')
    expect(screen.getByRole('link', { name: /Say Hello/ })).toHaveAttribute('href', '/learn/js/basics/say-hello')
  })

  afterEach(cleanup)

  it('loads the river and switches between Newest and Top', () => {
    render(<MemoryRouter><CommunityPage /></MemoryRouter>)

    expect(mocks.queries.at(-1)).toMatchObject({ feed: true, sort: 'recent', limit: 20 })
    fireEvent.change(screen.getByRole('combobox', { name: 'Sort' }), { target: { value: 'top' } })
    expect(mocks.queries.at(-1)).toMatchObject({ feed: true, sort: 'top', limit: 20 })
  })

  it('renders a grouped activity rollup as one small card with profile links', () => {
    mocks.items = [{
      ...base,
      id: 'activity-1',
      kind: 'ACTIVITY',
      author: null,
      activity: {
        event: 'challenge_solved',
        count: 1206,
        actors: [{ username: 'nick', avatarKey: null }, { username: 'alex', avatarKey: null }],
        subject: { kind: 'challenge', id: 'say-hello', title: 'Say Hello', href: '/learn/js/basics/say-hello' },
      },
    }]
    render(<MemoryRouter><CommunityPage /></MemoryRouter>)

    const card = screen.getByRole('article', { name: 'Community activity' })
    expect(card).toHaveTextContent('@nick, @alex and 1.2K others solved Say Hello')
    expect(within(card).getByRole('link', { name: '@nick' })).toHaveAttribute('href', '/nick')
    expect(within(card).getByRole('link', { name: 'Say Hello' })).toHaveAttribute('href', '/learn/js/basics/say-hello')
  })

  it('renders a titled YouTube post as a large card that loads the player only on click', () => {
    mocks.items = [{
      ...base,
      id: 'post-1',
      kind: 'POST',
      title: 'Debugging closures',
      hasCustomTitle: true,
      body: 'A walkthrough.',
      author: { username: 'teacher', avatarKey: null, isOwner: false },
      media: [{ type: 'youtube', url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', videoId: 'dQw4w9WgXcQ' }],
    }]
    const { container } = render(<MemoryRouter><CommunityPage /></MemoryRouter>)

    expect(screen.getByRole('heading', { name: 'Debugging closures' })).toBeInTheDocument()
    expect(container.querySelector('iframe')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Play video: Debugging closures' }))
    expect(container.querySelector('iframe')?.getAttribute('src')).toContain('youtube-nocookie.com/embed/dQw4w9WgXcQ')
  })

  it('posts from the modal with an optional title, a validated video and a curriculum link', async () => {
    render(<MemoryRouter><CommunityPage /></MemoryRouter>)
    fireEvent.click(screen.getByRole('button', { name: 'What are you building?' }))
    const dialog = screen.getByRole('dialog', { name: 'New post' })

    fireEvent.change(within(dialog).getByLabelText('Post'), { target: { value: 'Check the event target first.' } })
    fireEvent.change(within(dialog).getByLabelText('YouTube link'), { target: { value: 'not a video' } })
    expect(within(dialog).getByRole('alert')).toHaveTextContent('youtube.com or youtu.be')
    expect(within(dialog).getByRole('button', { name: 'Post' })).toBeDisabled()

    fireEvent.change(within(dialog).getByLabelText('YouTube link'), { target: { value: 'https://youtu.be/dQw4w9WgXcQ' } })
    expect(within(dialog).getByRole('button', { name: 'Play video' })).toBeInTheDocument()
    fireEvent.change(within(dialog).getByLabelText('Link a challenge, project, or read'), { target: { value: '/knowledge/lessons/closures' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Post' }))

    expect(mocks.createPost).toHaveBeenCalledWith({
      body: 'Check the event target first.',
      media: [{ type: 'youtube', url: 'https://youtu.be/dQw4w9WgXcQ' }],
      link: { kind: 'knowledge', id: 'closures' },
    })
    await vi.waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })
})
