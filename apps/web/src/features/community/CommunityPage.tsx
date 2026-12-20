import { useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import {
  useCommunityEntries,
  useCommunityRiverHead,
  useCommunityRails,
  useCreateCommunityPost,
  useCurrentUser,
  useMyCommunityRails,
  useRefreshCommunityEntries,
  type CommunityEntrySummary,
} from '@code-trainer/sdk'
import { AvatarPill } from '../profile/AvatarPill'
import { CodeBreak, MembersShelf, MembersStrip, MIN_MEMBERS, PromptBreak, splitMembers } from './CommunityBreaks'
import { FeaturedRail, PersonalRail } from './CommunityRails'
import { PostComposerModal } from './PostComposerModal'
import { useAutoLoad } from './useAutoLoad'
import { RiverEntry } from './RiverCards'
import { breakPositions, arrangeRiver, detectMedia, joinDraftCode, splitDraftCode, stripMediaUrls, isQuietRiver, pickRediscovery } from './riverFormat'

/** Pages loaded automatically by scrolling before the Load more button takes over. */
const AUTO_LOAD_PAGES = 5
const RIVER_QUERY = { feed: true, sort: 'recent', limit: 20 } as const
const TOP_QUERY = { feed: true, sort: 'top', limit: 10 } as const

export function CommunityPage() {
  const [composerOpen, setComposerOpen] = useState(false)
  const [draft, setDraft] = useState('')
  const [composerError, setComposerError] = useState<string | null>(null)
  // Posts this visitor published, shown at the top until the refetched river includes them.
  const [posted, setPosted] = useState<CommunityEntrySummary[]>([])
  const currentUser = useCurrentUser()
  const entries = useCommunityEntries(RIVER_QUERY)
  const refreshRiver = useRefreshCommunityEntries(RIVER_QUERY)
  const firstLoaded = entries.data?.pages[0]?.items[0]
  const head = useCommunityRiverHead(RIVER_QUERY, firstLoaded)
  const createPost = useCreateCommunityPost()
  // Loading a page never moves cards already shown, and repeats across pages are dropped.
  const items = useMemo(() => arrangeRiver(entries.data?.pages.map((page) => page.items) ?? []), [entries.data])
  const pageCount = entries.data?.pages.length ?? 0
  // Scrolling loads the next page by itself for the first few pages; after that the button takes over,
  // so the bottom of the page stays reachable. The button is always there for keyboards and screen readers.
  const autoLoad = Boolean(entries.hasNextPage) && !entries.isFetchingNextPage && !entries.isFetchNextPageError && pageCount < AUTO_LOAD_PAGES
  const sentinel = useAutoLoad<HTMLDivElement>(autoLoad, () => void entries.fetchNextPage())
  const user = currentUser.data
  const rails = useCommunityRails()
  const myRails = useMyCommunityRails(Boolean(user))
  const members = splitMembers(rails.data?.members ?? [], user?.username)
  const followedMembers = myRails.data?.followedMembers
  const follow = useMemo(() => ({ signedIn: Boolean(user), followed: new Set(followedMembers ?? []) }), [user, followedMembers])
  const shelfMembers = members.shelf
  // In a quiet period, one older, well-received post comes back as the first break. Costs one request,
  // only then: the top list is never fetched while the river has fresh activity.
  const quiet = isQuietRiver(firstLoaded?.activityAt)
  const topEntries = useCommunityEntries(TOP_QUERY, quiet)
  const rediscovered = quiet ? pickRediscovery(topEntries.data?.pages[0]?.items ?? [], new Set(items.map((item) => item.id))) : null
  const breaks: ReactNode[] = [
    rediscovered ? <RiverEntry key={`break-rediscover-${rediscovered.id}`} entry={rediscovered} /> : null,
    rails.data?.prompt ? <PromptBreak key="break-prompt" prompt={rails.data.prompt} /> : null,
    shelfMembers.length >= MIN_MEMBERS ? <MembersShelf key="break-shelf" members={shelfMembers} {...follow} /> : null,
    rails.data?.code ? <CodeBreak key="break-code" code={rails.data.code} /> : null,
  ].filter(Boolean)
  const positions = breakPositions(items.length, breaks.length)
  const fetchedIds = new Set(items.map((item) => item.id))
  const localPosts = posted.filter((post) => !fetchedIds.has(post.id))
  // Something newer than the top of the loaded river: a new entry, or a rollup that moved since.
  const newest = head.data
  const hasNewer = Boolean(newest && firstLoaded && !posted.some((post) => post.id === newest.id)
    && (newest.id !== firstLoaded.id || newest.activityAt !== firstLoaded.activityAt))

  function showNewer() {
    window.scrollTo({ top: 0, behavior: 'smooth' })
    void refreshRiver()
  }

  /** Publishes the draft; the post joins the river only once the server has accepted it. */
  async function publish() {
    if (!user || createPost.isPending) return
    // Media comes from the prose only, so a URL inside a code block stays code.
    const { text, code } = splitDraftCode(draft)
    const media = detectMedia(text)
    const body = joinDraftCode(stripMediaUrls(text, media), code).trim()
    setComposerError(null)
    try {
      const created = await createPost.mutateAsync({
        ...(body ? { body } : {}),
        ...(media.length ? { media: media.map(({ type, url }) => ({ type, url })) } : {}),
      })
      setPosted((posts) => [created, ...posts])
      setDraft('')
      setComposerOpen(false)
    } catch (reason) {
      setComposerError(reason instanceof Error ? reason.message : 'Your post could not be published')
    }
  }

  return (
    <div className="community-layout">
      <div className="community-layout__left"><FeaturedRail /></div>
      <div className="river-page">
        <h1 className="sr-only">Community</h1>
        {user ? (
          <div className="river-composer-bar">
            <AvatarPill avatarKey={user.avatarKey} name={user.username ?? user.displayName} size={32} />
            <button type="button" className="river-composer-bar__prompt" onClick={() => setComposerOpen(true)}>
              Post to the community
            </button>
          </div>
        ) : (
          <div className="river-composer-bar river-composer-bar--signed-out">
            <p><Link to="/profile">Sign in</Link> to post.</p>
          </div>
        )}

        <MembersStrip members={members.strip} {...follow} />

        {hasNewer && !entries.isFetching ? (
          <button type="button" className="river-newer" onClick={showNewer}>New posts</button>
        ) : null}

        <section className="river-feed" aria-label="Community river" aria-busy={entries.isLoading}>
          {localPosts.map((post) => <RiverEntry key={post.id} entry={post} />)}
          {entries.isLoading ? (
            <>
              <div className="river-skeleton river-skeleton--small" />
              <div className="river-skeleton river-skeleton--large" />
              <div className="river-skeleton river-skeleton--small" />
            </>
          ) : null}
          {entries.isError && items.length === 0 && localPosts.length === 0 ? (
            <div className="river-empty" role="alert">
              <p>The river could not be loaded.</p>
              <button type="button" className="river-text-button" onClick={() => void entries.refetch()}>Try again</button>
            </div>
          ) : null}
          {!entries.isLoading && !entries.isError && items.length === 0 && localPosts.length === 0 ? (
            <div className="river-empty"><p>Nothing here yet. Be the first to post.</p></div>
          ) : null}
          {items.flatMap((entry, index) => {
            const breakIndex = positions.indexOf(index + 1)
            return breakIndex === -1 ? [<RiverEntry key={entry.id} entry={entry} />] : [<RiverEntry key={entry.id} entry={entry} />, breaks[breakIndex]]
          })}
        </section>

        <div ref={sentinel} className="river-sentinel" aria-hidden="true" />
        {entries.isFetchNextPageError ? (
          <button type="button" className="river-more" onClick={() => void entries.fetchNextPage()}>
            Couldn’t load more. Try again
          </button>
        ) : entries.hasNextPage ? (
          <button
            type="button"
            className="river-more"
            disabled={entries.isFetchingNextPage}
            onClick={() => void entries.fetchNextPage()}
          >
            {entries.isFetchingNextPage ? 'Loading…' : 'Load more'}
          </button>
        ) : null}

        {composerOpen && user ? (
          <PostComposerModal
            author={{ username: user.username, avatarKey: user.avatarKey }}
            value={draft}
            error={composerError}
            posting={createPost.isPending}
            onChange={setDraft}
            onSubmit={() => void publish()}
            onClose={() => setComposerOpen(false)}
          />
        ) : null}
      </div>
      <div className="community-layout__right"><PersonalRail /></div>
    </div>
  )
}
