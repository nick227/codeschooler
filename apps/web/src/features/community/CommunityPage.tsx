import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useCommunityEntries, useCurrentUser } from '@code-trainer/sdk'
import { AvatarPill } from '../profile/AvatarPill'
import { PostComposerModal } from './PostComposerModal'
import { RiverEntry } from './RiverCards'

export function CommunityPage() {
  const [sort, setSort] = useState<'recent' | 'top'>('recent')
  const [composer, setComposer] = useState<null | 'text' | 'video'>(null)
  const currentUser = useCurrentUser()
  const entries = useCommunityEntries({ feed: true, sort, limit: 20 })
  const items = entries.data?.pages.flatMap((page) => page.items) ?? []
  const user = currentUser.data

  return (
    <div className="river-page">
      <h1 className="sr-only">Community</h1>
      {user ? (
        <div className="river-composer-bar">
          <AvatarPill avatarKey={user.avatarKey} name={user.displayName} size={32} />
          <button type="button" className="river-composer-bar__prompt" onClick={() => setComposer('text')}>
            Share a tip, walkthrough, or question…
          </button>
          <button type="button" className="river-composer-bar__icon" aria-label="Post a YouTube video" onClick={() => setComposer('video')}>
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><rect x="2.5" y="5.5" width="19" height="13" rx="3" fill="none" stroke="currentColor" strokeWidth="1.6" /><path d="M10 9.2v5.6l4.8-2.8z" fill="currentColor" /></svg>
          </button>
        </div>
      ) : (
        <div className="river-composer-bar river-composer-bar--signed-out">
          <p><Link to="/profile">Sign in</Link> to share a tip, walkthrough, or question.</p>
        </div>
      )}

      <div className="river-controls">
        <select className="river-sort" aria-label="Sort" value={sort} onChange={(event) => setSort(event.target.value as 'recent' | 'top')}>
          <option value="recent">Newest</option>
          <option value="top">Top</option>
        </select>
      </div>

      <section className="river-feed" aria-label="Community river" aria-busy={entries.isLoading}>
        {entries.isLoading ? (
          <>
            <div className="river-skeleton river-skeleton--small" />
            <div className="river-skeleton river-skeleton--large" />
            <div className="river-skeleton river-skeleton--small" />
          </>
        ) : null}
        {entries.isError ? (
          <div className="river-empty" role="alert">
            <p>The river could not be loaded.</p>
            <button type="button" className="river-text-button" onClick={() => void entries.refetch()}>Try again</button>
          </div>
        ) : null}
        {!entries.isLoading && !entries.isError && items.length === 0 ? (
          <div className="river-empty"><p>Nothing here yet. Share the first tip.</p></div>
        ) : null}
        {items.map((entry) => <RiverEntry key={entry.id} entry={entry} />)}
      </section>

      {entries.hasNextPage ? (
        <button
          type="button"
          className="river-more"
          disabled={entries.isFetchingNextPage}
          onClick={() => void entries.fetchNextPage()}
        >
          {entries.isFetchingNextPage ? 'Loading…' : 'Load more'}
        </button>
      ) : null}

      {composer ? <PostComposerModal focusVideo={composer === 'video'} onClose={() => setComposer(null)} /> : null}
    </div>
  )
}
