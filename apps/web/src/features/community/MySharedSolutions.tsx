import { useMyCommunityEntries } from '@code-trainer/sdk'
import { CommunityEntryManagement } from './CommunityEntryManagement'

export function MySharedSolutions() {
  const entries = useMyCommunityEntries()
  const items = entries.data?.pages.flatMap((page) => page.items) ?? []

  return (
    <section className="profile-section ui-stack" aria-label="My shared solutions">
      <div className="section-header">
        <div>
          <h2 className="section-title">My Shared Solutions</h2>
          <p className="section-desc">Rename or unpublish solutions without interrupting your challenge work.</p>
        </div>
      </div>
      {entries.isLoading ? <p role="status">Loading shared solutions…</p> : null}
      {entries.isError ? (
        <div role="alert">
          <p>Your shared solutions could not be loaded.</p>
          <button type="button" onClick={() => void entries.refetch()}>Try again</button>
        </div>
      ) : null}
      {!entries.isLoading && !entries.isError && items.length === 0 ? (
        <p className="profile-subtitle">You don’t have any shared solutions yet.</p>
      ) : null}
      <div className="profile-shared-solutions">
        {items.map((entry) => (
          <article key={entry.id} className="profile-shared-solution">
            <div>
              <h3>{entry.title}</h3>
              <p>{entry.isPublished ? 'Published' : 'Unpublished'} · {new Date(entry.createdAt).toLocaleDateString()} · {entry.likeCount} likes</p>
            </div>
            <CommunityEntryManagement entry={entry} />
          </article>
        ))}
      </div>
      {entries.hasNextPage ? (
        <button type="button" disabled={entries.isFetchingNextPage} onClick={() => void entries.fetchNextPage()}>
          {entries.isFetchingNextPage ? 'Loading…' : 'Load more shared solutions'}
        </button>
      ) : null}
    </section>
  )
}
