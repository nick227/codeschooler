import { useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import {
  useCommunityEntries,
  useCommunityRails,
  useCreateCommunityPost,
  useCurrentUser,
  useMyCommunityRails,
  type CommunityEntrySummary,
} from '@code-trainer/sdk'
import { AvatarPill } from '../profile/AvatarPill'
import { CodeBreak, MembersShelf, MembersStrip, MIN_MEMBERS, PromptBreak, STRIP_MEMBERS } from './CommunityBreaks'
import { FeaturedRail, PersonalRail } from './CommunityRails'
import { PostComposerModal } from './PostComposerModal'
import { RiverEntry } from './RiverCards'
import { breakPositions, detectMedia, stripMediaUrls } from './riverFormat'

/** A post shown at the top of the river before the server has answered. */
interface PendingPost {
  tempId: string
  entry: CommunityEntrySummary
  /** Set once the server confirms; the local copy stays until the refetched river contains it. */
  confirmedId?: string
}

export function CommunityPage() {
  const [composerOpen, setComposerOpen] = useState(false)
  const [draft, setDraft] = useState('')
  const [composerError, setComposerError] = useState<string | null>(null)
  const [pending, setPending] = useState<PendingPost[]>([])
  const currentUser = useCurrentUser()
  const entries = useCommunityEntries({ feed: true, sort: 'recent', limit: 20 })
  const createPost = useCreateCommunityPost()
  const items = entries.data?.pages.flatMap((page) => page.items) ?? []
  const user = currentUser.data
  const rails = useCommunityRails()
  const myRails = useMyCommunityRails(Boolean(user))
  const members = (rails.data?.members ?? []).filter((member) => member.username !== user?.username)
  const followedMembers = myRails.data?.followedMembers
  const follow = useMemo(() => ({ signedIn: Boolean(user), followed: new Set(followedMembers ?? []) }), [user, followedMembers])
  const shelfMembers = members.slice(STRIP_MEMBERS)
  const breaks: ReactNode[] = [
    rails.data?.prompt ? <PromptBreak key="break-prompt" prompt={rails.data.prompt} /> : null,
    shelfMembers.length >= MIN_MEMBERS ? <MembersShelf key="break-shelf" members={shelfMembers} {...follow} /> : null,
    rails.data?.code ? <CodeBreak key="break-code" code={rails.data.code} /> : null,
  ].filter(Boolean)
  const positions = breakPositions(items.length, breaks.length)
  const fetchedIds = new Set(items.map((item) => item.id))
  const localPosts = pending.filter((post) => !post.confirmedId || !fetchedIds.has(post.confirmedId))

  async function publish() {
    if (!user) return
    const text = draft
    const media = detectMedia(text)
    const body = stripMediaUrls(text, media)
    const now = new Date().toISOString()
    const tempId = `pending-${Date.now()}`
    const entry: CommunityEntrySummary = {
      id: tempId,
      kind: 'POST',
      curriculumId: null,
      title: null,
      body: body || null,
      hasCustomTitle: false,
      matchesReference: false,
      likeCount: 0,
      commentCount: 0,
      viewerHasLiked: false,
      isPublished: true,
      createdAt: now,
      activityAt: now,
      author: { username: user.username, avatarKey: user.avatarKey, isOwner: true },
      media,
      link: null,
      activity: null,
    }
    setPending((posts) => [{ tempId, entry }, ...posts])
    setDraft('')
    setComposerError(null)
    setComposerOpen(false)
    try {
      const created = await createPost.mutateAsync({
        ...(body ? { body } : {}),
        ...(media.length ? { media: media.map(({ type, url }) => ({ type, url })) } : {}),
      })
      setPending((posts) => posts.map((post) => post.tempId === tempId
        ? { ...post, entry: { ...entry, ...created }, confirmedId: created.id }
        : post))
    } catch (reason) {
      setPending((posts) => posts.filter((post) => post.tempId !== tempId))
      setDraft(text)
      setComposerError(reason instanceof Error ? reason.message : 'Your post could not be published')
      setComposerOpen(true)
    }
  }

  return (
    <div className="community-layout">
      <div className="community-layout__left"><FeaturedRail /></div>
      <div className="river-page">
        <h1 className="sr-only">Community</h1>
        <MembersStrip members={members.slice(0, STRIP_MEMBERS)} {...follow} />
        {user ? (
          <div className="river-composer-bar">
            <AvatarPill avatarKey={user.avatarKey} name={user.username ?? user.displayName} size={32} />
            <button type="button" className="river-composer-bar__prompt" onClick={() => setComposerOpen(true)}>
              {draft.trim() ? draft.trim().split('\n')[0] : 'What are you building?'}
            </button>
          </div>
        ) : (
          <div className="river-composer-bar river-composer-bar--signed-out">
            <p><Link to="/profile">Sign in</Link> to post.</p>
          </div>
        )}

        <section className="river-feed" aria-label="Community river" aria-busy={entries.isLoading}>
          {localPosts.map((post) => <RiverEntry key={post.tempId} entry={post.entry} pending={!post.confirmedId} />)}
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
