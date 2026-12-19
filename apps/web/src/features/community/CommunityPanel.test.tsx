import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CommunityPanel } from './CommunityPanel'

const mocks = vi.hoisted(() => ({
  items: [] as Array<Record<string, unknown>>,
  referenceCount: 0,
  snapshot: { source: 'const answer = 42;' } as Record<string, unknown>,
  createComment: vi.fn(),
}))

vi.mock('@code-trainer/sdk', () => ({
  useCommunityEntries: (query: { matchesReference: boolean }) => {
    const items = mocks.items.filter((item) => item.matchesReference === query.matchesReference)
    return {
      data: { pages: [{ items, referenceCount: mocks.referenceCount, totalCount: query.matchesReference ? mocks.referenceCount : items.length, nextCursor: null }] },
      isLoading: false,
      isError: false,
      hasNextPage: false,
      isFetchingNextPage: false,
      fetchNextPage: vi.fn(),
      refetch: vi.fn(),
    }
  },
  useCurrentUser: () => ({ data: { username: 'viewer' } }),
  useCommunityEntry: (_id: string, enabled: boolean) => ({
    data: enabled ? { snapshot: mocks.snapshot } : undefined,
    isLoading: false,
    isError: false,
  }),
  useCommunityComments: () => ({ data: { pages: [{ items: [], nextCursor: null }] }, isLoading: false, isError: false, hasNextPage: false, isFetchingNextPage: false, fetchNextPage: vi.fn() }),
  useCreateCommunityComment: () => ({ isPending: false, mutateAsync: mocks.createComment }),
  useDeleteCommunityComment: () => ({ isPending: false, mutateAsync: vi.fn() }),
  useToggleCommunityLike: () => ({ isPending: false, mutateAsync: vi.fn() }),
  useUpdateCommunityEntry: () => ({ isPending: false, mutateAsync: vi.fn() }),
}))

function entry(id: string, matchesReference = false, kind = 'CHALLENGE_SOLUTION') {
  return {
    id,
    kind,
    curriculumId: 'challenge-1',
    title: `Solution ${id}`,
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

describe('CommunityPanel', () => {
  beforeEach(() => {
    mocks.items = [entry('distinct')]
    mocks.referenceCount = 0
    mocks.snapshot = { source: 'const answer = 42;' }
    mocks.createComment.mockReset().mockResolvedValue({})
  })

  afterEach(cleanup)

  it('keeps code behind one spoiler action until the learner has completed the challenge', () => {
    render(<CommunityPanel challengeId="challenge-1" completed={false} />)

    expect(screen.queryByText('const answer = 42;')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Reveal solution' }))
    expect(screen.getByText('const answer = 42;')).toBeVisible()
  })

  it('uses the completion-aware label and collapses reference matches into one group', () => {
    mocks.items = [entry('distinct'), entry('reference', true)]
    mocks.referenceCount = 8
    render(<CommunityPanel challengeId="challenge-1" completed />)

    expect(screen.getByRole('button', { name: 'View solution' })).toBeVisible()
    expect(screen.getByRole('button', { name: '8 learners matched the reference solution' })).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('heading', { name: 'Solution reference' })).toBeNull()
  })

  it('reveals multi-file Project snapshots and lets learners comment on them', async () => {
    mocks.items = [entry('project', false, 'PROJECT_SOLUTION')]
    mocks.snapshot = {
      files: [
        { path: '/index.html', content: '<main></main>' },
        { path: '/src/main.js', content: 'startApp()' },
      ],
      entryFile: '/src/main.js',
    }
    render(<CommunityPanel kind="PROJECT_SOLUTION" curriculumId="project-1" completed={false} />)

    fireEvent.click(screen.getByRole('button', { name: 'Reveal project files' }))
    fireEvent.change(screen.getByLabelText('File'), { target: { value: '/src/main.js' } })
    expect(await screen.findByText('startApp()')).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: 'Comments · 0' }))
    fireEvent.change(screen.getByLabelText('Add a comment'), { target: { value: 'Nice structure.' } })
    fireEvent.click(screen.getByRole('button', { name: 'Post comment' }))

    expect(mocks.createComment).toHaveBeenCalledWith({ entryId: 'project', body: { body: 'Nice structure.' } })
  })
})
