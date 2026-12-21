import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CommunityPage } from './CommunityPage'

const mocks = vi.hoisted(() => ({
  items: [] as Array<Record<string, unknown>>,
  queries: [] as Array<Record<string, unknown>>,
  createPost: vi.fn(),
  detail: undefined as Record<string, unknown> | undefined,
  featured: [] as Array<Record<string, unknown>>,
  members: [] as Array<Record<string, unknown>>,
  prompt: null as Record<string, unknown> | null,
  code: null as Record<string, unknown> | null,
  toggleFollow: vi.fn(),
  entriesError: false,
  hasNextPage: false,
  fetchNextPage: vi.fn(),
  myRailsError: false,
  myRails: undefined as Record<string, unknown> | undefined,
  head: undefined as Record<string, unknown> | null | undefined,
  refreshRiver: vi.fn(),
  detailRequests: [] as string[],
  topItems: [] as Array<Record<string, unknown>>,
}))

vi.mock('@code-trainer/sdk', () => ({
  useCommunityEntries: (query: Record<string, unknown>, enabled = true) => {
    mocks.queries.push({ ...query, enabled })
    const items = query.sort === 'top' ? (enabled ? mocks.topItems : []) : mocks.items
    return {
      data: { pages: [{ items, nextCursor: null }] },
      isLoading: false,
      isError: mocks.entriesError,
      hasNextPage: mocks.hasNextPage,
      isFetchingNextPage: false,
      fetchNextPage: mocks.fetchNextPage,
      refetch: vi.fn(),
      isFetching: false,
    }
  },
  useCommunityRiverHead: (_query: unknown, seed: unknown) => ({ data: mocks.head === undefined ? seed : mocks.head }),
  useRefreshCommunityEntries: () => mocks.refreshRiver,
  useCreateCommunityPost: () => ({ isPending: false, mutateAsync: mocks.createPost }),
  useCurrentUser: () => ({ data: { id: 'viewer', username: 'learner', displayName: 'Learner', avatarKey: null } }),
  useCommunityEntry: (entryId: string, enabled = true) => {
    if (enabled) mocks.detailRequests.push(entryId)
    return { data: enabled ? mocks.detail : undefined, isLoading: false, isError: false }
  },
  useCommunityComments: () => ({ data: { pages: [{ items: [] }] }, isLoading: false, isError: false, hasNextPage: false, isFetchingNextPage: false, fetchNextPage: vi.fn() }),
  useCreateCommunityComment: () => ({ isPending: false, mutateAsync: vi.fn() }),
  useDeleteCommunityComment: () => ({ isPending: false, mutateAsync: vi.fn() }),
  useToggleCommunityLike: () => ({ isPending: false, mutate: vi.fn() }),
  useUpdateProfile: () => ({ isPending: false, mutateAsync: vi.fn() }),
  useUpdateCommunityEntry: () => ({ isPending: false, mutateAsync: vi.fn() }),
  useCommunityRails: () => ({ data: { featured: mocks.featured, members: mocks.members, prompt: mocks.prompt, code: mocks.code } }),
  useToggleFollow: () => ({ isPending: false, mutate: mocks.toggleFollow }),
  useMyCommunityRails: () => ({ data: mocks.myRails, isLoading: false, isError: mocks.myRailsError }),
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
    mocks.featured = []
    mocks.myRails = undefined
    mocks.members = []
    mocks.prompt = null
    mocks.code = null
    mocks.toggleFollow.mockReset()
    mocks.entriesError = false
    mocks.myRailsError = false
    mocks.hasNextPage = false
    mocks.fetchNextPage.mockReset()
    mocks.head = undefined
    mocks.refreshRiver.mockReset()
    mocks.detailRequests = []
    mocks.topItems = []
  })

  it('brings back an older, liked post only when the river has been quiet for a day', () => {
    const old = { ...posts(1)[0]!, id: 'old-gem', body: 'An older post worth another look', likeCount: 4, createdAt: '2026-11-01T00:00:00.000Z', activityAt: '2026-11-01T00:00:00.000Z' }
    mocks.topItems = [old]
    const stale = posts(4).map((post) => ({ ...post, activityAt: '2026-12-01T00:00:00.000Z' }))
    mocks.items = stale
    const { container, unmount } = render(<MemoryRouter><CommunityPage /></MemoryRouter>)
    expect(container.querySelector('#entry-old-gem')).not.toBeNull()
    expect(mocks.queries.some((query) => query.sort === 'top' && query.enabled)).toBe(true)
    unmount()

    mocks.queries = []
    mocks.items = posts(4).map((post) => ({ ...post, activityAt: new Date().toISOString() }))
    const fresh = render(<MemoryRouter><CommunityPage /></MemoryRouter>)
    expect(fresh.container.querySelector('#entry-old-gem')).toBeNull()
    expect(mocks.queries.some((query) => query.sort === 'top' && query.enabled)).toBe(false)
  })

  it('shows a solution preview from the river without fetching the whole entry', () => {
    mocks.items = [{
      ...posts(1)[0]!,
      id: 'sol',
      kind: 'CHALLENGE_SOLUTION',
      body: null,
      curriculumId: 'js-say-hello',
      codePreview: { source: 'const greeting = "hi"', lineCount: 14, path: null },
    }]
    const { container } = render(<MemoryRouter><CommunityPage /></MemoryRouter>)
    expect(container.querySelector('.river-code')?.textContent).toContain('const greeting')
    expect(container.querySelector('.river-code')?.classList.contains('is-truncated')).toBe(true)
    expect(mocks.detailRequests).toEqual([])
  })

  it('offers New posts only when the server has something newer than the top of the river', () => {
    const loaded = posts(2)
    mocks.items = loaded
    const { rerender } = render(<MemoryRouter><CommunityPage /></MemoryRouter>)
    expect(screen.queryByRole('button', { name: 'New posts' })).toBeNull()

    mocks.head = { ...loaded[0]!, id: 'fresh', activityAt: '2026-12-21T00:00:00.000Z' }
    rerender(<MemoryRouter><CommunityPage /></MemoryRouter>)
    window.scrollTo = vi.fn()
    fireEvent.click(screen.getByRole('button', { name: 'New posts' }))
    expect(mocks.refreshRiver).toHaveBeenCalledTimes(1)
  })

  it('shows an entry once even if a page repeats it', () => {
    const [first, second] = posts(2)
    mocks.items = [first!, second!, { ...first! }]
    const { container } = render(<MemoryRouter><CommunityPage /></MemoryRouter>)
    expect(container.querySelectorAll('#entry-p0')).toHaveLength(1)
  })

  it('loads the next page when the end of the river scrolls into view, and keeps the button', () => {
    let trigger: (entries: Array<{ isIntersecting: boolean }>) => void = () => {}
    class FakeObserver {
      constructor(callback: (entries: Array<{ isIntersecting: boolean }>) => void) { trigger = callback }
      observe() {}
      disconnect() {}
    }
    vi.stubGlobal('IntersectionObserver', FakeObserver)
    mocks.items = posts(4)
    mocks.hasNextPage = true
    render(<MemoryRouter><CommunityPage /></MemoryRouter>)
    expect(screen.getByRole('button', { name: 'Load more' })).toBeTruthy()
    trigger([{ isIntersecting: false }])
    expect(mocks.fetchNextPage).not.toHaveBeenCalled()
    trigger([{ isIntersecting: true }])
    expect(mocks.fetchNextPage).toHaveBeenCalledTimes(1)
    vi.unstubAllGlobals()
  })

  it('keeps loaded entries on screen without an error banner when a refetch fails', () => {
    mocks.items = posts(2)
    mocks.entriesError = true
    render(<MemoryRouter><CommunityPage /></MemoryRouter>)
    expect(screen.queryByRole('alert')).toBeNull()
    expect(screen.getByText('Post number 0')).toBeTruthy()
  })

  it('shows the error banner only when nothing loaded', () => {
    mocks.entriesError = true
    render(<MemoryRouter><CommunityPage /></MemoryRouter>)
    expect(screen.getByRole('alert').textContent).toContain('could not be loaded')
  })

  it('gives a new member a start-here pick and people to follow instead of empty sections', () => {
    mocks.members = [member('learner'), ...Array.from({ length: 8 }, (_, index) => member(`dev${index}`))]
    mocks.myRails = {
      followedMembers: ['dev5'],
      profile: { username: 'learner', avatarKey: null, followerCount: 0, followingCount: 1 },
      continue: [],
      startHere: { kind: 'challenge', id: 'c0', title: 'Say Hello', href: '/learn/t/s/c0', detail: 'Getting started' },
      followingActivity: [],
    }
    render(<MemoryRouter><CommunityPage /></MemoryRouter>)
    const you = screen.getByRole('complementary', { name: 'You' })
    expect(within(you).getByText('Start here')).toBeTruthy()
    expect(within(you).getByRole('link', { name: /Say Hello/ }).getAttribute('href')).toBe('/learn/t/s/c0')
    const people = within(you).getByRole('region', { name: 'People to follow' })
    // dev0–dev4 are already in the strip and dev5 is followed, so the rail suggests only the rest.
    expect(within(people).getAllByRole('button').map((button) => button.getAttribute('aria-label'))).toEqual(['Follow @dev6', 'Follow @dev7'])
    expect(within(screen.getByRole('region', { name: 'Featured members' })).getAllByRole('listitem')).toHaveLength(5)
  })

  it('still shows the profile card, a featured pick and suggestions when the personal rail fails', () => {
    mocks.myRailsError = true
    mocks.featured = [{ kind: 'project', id: 'p1', title: 'Team Task Board', href: '/projects/v2/p1', detail: '5 milestones' }]
    mocks.members = [member('maya'), member('ola')]
    render(<MemoryRouter><CommunityPage /></MemoryRouter>)
    const you = screen.getByRole('complementary', { name: 'You' })
    expect(within(you).getByRole('link', { name: /@learner/ }).getAttribute('href')).toBe('/learner')
    expect(within(you).queryByText(/followers/)).toBeNull()
    expect(within(you).getByText('Start here')).toBeTruthy()
    expect(within(you).getByRole('link', { name: /Team Task Board/ })).toBeTruthy()
    expect(within(you).getByRole('button', { name: 'Follow @maya' })).toBeTruthy()
    expect(you.querySelector('.rail__skeleton')).toBeNull()
  })

  const member = (username: string, stat: string | null = null) => ({ username, avatarKey: null, stat })
  const posts = (count: number) => Array.from({ length: count }, (_, index) => ({
    ...base, id: `p${index}`, kind: 'POST', body: `Post number ${index}`,
    author: { id: `a${index}`, username: `author${index}`, displayName: `Author ${index}`, avatarKey: null, isOwner: false },
  }))

  it('shows featured members above the river with follow state, leaving out the viewer', () => {
    mocks.members = [member('learner'), member('maya', '12 solved'), member('ola'), member('kenji')]
    mocks.myRails = { followedMembers: ['ola'], profile: { username: 'learner', avatarKey: null, followerCount: 0, followingCount: 1 }, continue: [], followingActivity: [] }
    render(<MemoryRouter><CommunityPage /></MemoryRouter>)
    const strip = screen.getByRole('region', { name: 'Featured members' })
    expect(within(strip).queryByText('@learner')).toBeNull()
    expect(within(strip).getByText('12 solved')).toBeTruthy()
    expect(within(strip).getByRole('link', { name: /@maya/ }).getAttribute('href')).toBe('/maya')
    expect(within(strip).getByRole('button', { name: 'Unfollow @ola' }).getAttribute('aria-pressed')).toBe('true')
    fireEvent.click(within(strip).getByRole('button', { name: 'Follow @maya' }))
    expect(mocks.toggleFollow).toHaveBeenCalledWith({ username: 'maya', following: true }, expect.anything())
    expect(within(strip).getByRole('button', { name: 'Unfollow @maya' })).toBeTruthy()
  })

  it('hides the members strip when there are too few members to fill it', () => {
    mocks.members = [member('maya'), member('ola')]
    render(<MemoryRouter><CommunityPage /></MemoryRouter>)
    expect(screen.queryByRole('region', { name: 'Featured members' })).toBeNull()
  })

  it('interleaves breaks only after enough real entries, in prompt, shelf, code order', () => {
    mocks.items = posts(14)
    mocks.members = Array.from({ length: 11 }, (_, index) => member(`dev${index}`))
    mocks.prompt = { id: 'iq-1', text: 'Explain closures to a new teammate.', href: '/interview' }
    mocks.code = { entryId: 'e1', author: { username: 'maya', avatarKey: null }, title: 'Create a Score', href: '/learn/t/s/c', excerpt: 'let a = 1\nlet b = 2\nconsole.log(a + b)' }
    const { container } = render(<MemoryRouter><CommunityPage /></MemoryRouter>)
    const feed = container.querySelector('.river-feed')!
    const order = [...feed.children].map((node) => node.classList.contains('river-break') ? node.getAttribute('aria-label') : 'entry')
    expect(order.slice(0, 5)).toEqual(['entry', 'entry', 'entry', 'Interview question', 'entry'])
    expect(order.filter((label) => label !== 'entry')).toEqual(['Interview question', 'More people to follow', 'Recent solution'])
    expect(order.indexOf('More people to follow')).toBe(9)
    expect(within(screen.getByRole('region', { name: 'More people to follow' })).getAllByRole('listitem')).toHaveLength(5)
  })

  it('renders announcements as their own card and puts the composer above the members strip', () => {
    mocks.items = [{
      ...base, id: 'a1', kind: 'ACTIVITY', author: null,
      announcement: { id: 'knowledge-library', title: 'Knowledge library', body: '295 short reads.', href: '/knowledge', linkLabel: 'Browse' },
    }]
    mocks.members = [member('maya'), member('ola'), member('kenji')]
    const { container } = render(<MemoryRouter><CommunityPage /></MemoryRouter>)
    const card = screen.getByRole('article', { name: 'Announcement: Knowledge library' })
    expect(within(card).getByText('codeschooler')).toBeTruthy()
    expect(within(card).getByText('295 short reads.')).toBeTruthy()
    expect(within(card).getByRole('link', { name: 'Browse →' }).getAttribute('href')).toBe('/knowledge')
    const composer = container.querySelector('.river-composer-bar')!
    const strip = screen.getByRole('region', { name: 'Featured members' })
    expect(composer.compareDocumentPosition(strip) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('shows no breaks in a short river', () => {
    mocks.items = posts(3)
    mocks.prompt = { id: 'iq-1', text: 'Explain closures.', href: '/interview' }
    render(<MemoryRouter><CommunityPage /></MemoryRouter>)
    expect(screen.queryByRole('region', { name: 'Interview question' })).toBeNull()
  })

  it('renders the featured rail and the personal rail around the river', () => {
    mocks.featured = [
      { kind: 'project', id: 'p1', title: 'Team Task Board', href: '/projects/v2/p1', detail: '5 milestones' },
      { kind: 'interview', id: 'i1', title: 'JavaScript Fundamentals', href: '/interview/setup/i1', detail: 'Mock interview' },
    ]
    mocks.myRails = {
      profile: { username: 'learner', avatarKey: null, followerCount: 1, followingCount: 2 },
      continue: [{ kind: 'challenge', id: 'c1', title: 'Say Hello', href: '/learn/t/s/c1', detail: 'Getting started' }],
      startHere: null,
      followingActivity: [{ entryId: 'e1', author: { username: 'maya', avatarKey: null }, text: 'Shipped a parser', createdAt: new Date().toISOString() }],
    }
    render(<MemoryRouter><CommunityPage /></MemoryRouter>)
    const featured = screen.getByRole('navigation', { name: 'Featured' })
    expect(within(featured).getByRole('link', { name: /Team Task Board/ }).getAttribute('href')).toBe('/projects/v2/p1')
    expect(within(featured).getByText('Mock interview')).toBeTruthy()
    const you = screen.getByRole('complementary', { name: 'You' })
    expect(within(you).getByText('1 follower · 2 following')).toBeTruthy()
    expect(within(you).getByRole('link', { name: /Say Hello/ }).getAttribute('href')).toBe('/learn/t/s/c1')
    expect(within(you).getByRole('link', { name: /@maya Shipped a parser/ }).getAttribute('href')).toBe('/maya')
  })

  it('hides empty personal sections', () => {
    mocks.myRails = { profile: { username: 'learner', avatarKey: null, followerCount: 0, followingCount: 0 }, continue: [], followingActivity: [] }
    render(<MemoryRouter><CommunityPage /></MemoryRouter>)
    expect(screen.queryByRole('navigation', { name: 'Featured' })).toBeNull()
    const you = screen.getByRole('complementary', { name: 'You' })
    expect(within(you).queryByText('Continue')).toBeNull()
    expect(within(you).queryByText('Following')).toBeNull()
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

  it('loads the newest river without a sort control', () => {
    render(<MemoryRouter><CommunityPage /></MemoryRouter>)

    expect(mocks.queries.find((query) => query.sort === 'recent')).toMatchObject({ feed: true, sort: 'recent', limit: 20 })
    expect(screen.queryByRole('combobox')).toBeNull()
  })

  it('labels authored system posts without inventing a member profile', () => {
    mocks.items = [{ ...base, id: 'system-post', kind: 'POST', author: null, body: 'Predict the output.' }]
    render(<MemoryRouter><CommunityPage /></MemoryRouter>)
    expect(screen.getByText('Codeschooler · System')).toBeInTheDocument()
    expect(screen.getByText('Predict the output.')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Codeschooler · System' })).toBeNull()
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

  it('renders pasted links into the live card and adds the post to the river only after the server accepts it', async () => {
    let resolvePost: (value: Record<string, unknown>) => void = () => {}
    mocks.createPost.mockImplementation(() => new Promise((resolve) => { resolvePost = resolve }))
    const { container } = render(<MemoryRouter><CommunityPage /></MemoryRouter>)
    fireEvent.click(screen.getByRole('button', { name: 'Post to the community' }))
    const dialog = screen.getByRole('dialog', { name: 'New post' })

    expect(within(dialog).queryByRole('tab')).toBeNull()
    expect(within(dialog).getByText('@learner')).toBeInTheDocument()
    fireEvent.change(within(dialog).getByLabelText('Post text'), {
      target: { value: 'Closures, explained https://youtu.be/dQw4w9WgXcQ\nhttps://img.example.test/a.png https://img.example.test/b.png' },
    })
    expect(within(dialog).getByRole('button', { name: 'Play video' })).toBeInTheDocument()
    expect(dialog.querySelectorAll('.river-image')).toHaveLength(2)
    // The draft stays in the composer: nothing behind it changes while typing.
    expect(container.querySelector('.river-composer-bar__prompt')).toHaveTextContent('Post to the community')
    expect(container.querySelector('.river-feed')).not.toHaveTextContent('Closures, explained')

    fireEvent.click(within(dialog).getAllByRole('button', { name: 'Remove image' })[1]!)
    expect(dialog.querySelectorAll('.river-image')).toHaveLength(1)
    expect(within(dialog).getByLabelText<HTMLTextAreaElement>('Post text').value).not.toContain('b.png')

    fireEvent.click(within(dialog).getByRole('button', { name: 'Post' }))
    expect(mocks.createPost).toHaveBeenCalledWith({
      body: 'Closures, explained',
      media: [{ type: 'youtube', url: 'https://youtu.be/dQw4w9WgXcQ' }, { type: 'image', url: 'https://img.example.test/a.png' }],
    })
    expect(screen.getByRole('dialog', { name: 'New post' })).toBeInTheDocument()
    expect(container.querySelector('.river-feed')).not.toHaveTextContent('Closures, explained')

    resolvePost({ ...base, id: 'post-9', kind: 'POST', body: 'Closures, explained', author: { username: 'learner', avatarKey: null, isOwner: true } })
    await vi.waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(container.querySelector('.river-feed > :first-child')).toHaveTextContent('Closures, explained')
    expect(container.querySelector('#entry-post-9')).toBeInTheDocument()
  })

  it('adds a code block with a language and an image link from the composer tools', async () => {
    mocks.createPost.mockResolvedValue({ ...base, id: 'post-c', kind: 'POST', body: 'x', author: { username: 'learner', avatarKey: null, isOwner: true } })
    render(<MemoryRouter><CommunityPage /></MemoryRouter>)
    fireEvent.click(screen.getByRole('button', { name: 'Post to the community' }))
    const dialog = screen.getByRole('dialog', { name: 'New post' })
    expect(within(dialog).getByText('Public')).toBeTruthy()

    fireEvent.change(within(dialog).getByLabelText('Post text'), { target: { value: 'Grouping rows' } })
    fireEvent.click(within(dialog).getByRole('button', { name: /Code/ }))
    fireEvent.change(within(dialog).getByLabelText('Code language'), { target: { value: 'ts' } })
    fireEvent.change(within(dialog).getByLabelText('Code'), { target: { value: 'const url = "https://img.example.test/x.png"' } })
    expect(within(dialog).getByRole('button', { name: /Code/ })).toBeDisabled()

    fireEvent.click(within(dialog).getByRole('button', { name: /Image or video/ }))
    fireEvent.change(within(dialog).getByLabelText('Image or video link'), { target: { value: 'https://img.example.test/a.png' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Add' }))
    // Only the prose link becomes media; the URL inside the code stays code.
    expect(dialog.querySelectorAll('.river-image')).toHaveLength(1)

    fireEvent.click(within(dialog).getByRole('button', { name: 'Post', exact: true } as never))
    expect(mocks.createPost).toHaveBeenCalledWith({
      body: 'Grouping rows\n\n```ts\nconst url = "https://img.example.test/x.png"\n```',
      media: [{ type: 'image', url: 'https://img.example.test/a.png' }],
    })
  })

  it('renders fenced code in posts as a labelled code block', () => {
    mocks.items = [{ ...posts(1)[0], body: 'Before\n\n```py\nprint("hi")\n```' }]
    const { container } = render(<MemoryRouter><CommunityPage /></MemoryRouter>)
    const block = container.querySelector('.river-card pre.river-code')
    expect(block?.getAttribute('data-language')).toBe('py')
    expect(block?.textContent).toBe('print("hi")')
    expect(container.querySelector('.river-card')).toHaveTextContent('Before')
  })

  it('keeps the draft in the open composer and adds nothing to the river when publishing fails', async () => {
    mocks.createPost.mockRejectedValue(new Error('Make your profile public before posting to Community'))
    const { container } = render(<MemoryRouter><CommunityPage /></MemoryRouter>)
    fireEvent.click(screen.getByRole('button', { name: 'Post to the community' }))
    fireEvent.change(screen.getByLabelText('Post text'), { target: { value: 'Hello river' } })
    fireEvent.click(screen.getByRole('button', { name: 'Post' }))

    const dialog = await screen.findByRole('dialog', { name: 'New post' })
    expect(within(dialog).getByRole('alert')).toHaveTextContent('Make your profile public')
    expect(within(dialog).getByLabelText<HTMLTextAreaElement>('Post text').value).toBe('Hello river')
    expect(container.querySelector('.river-feed')).not.toHaveTextContent('Hello river')
  })
})
