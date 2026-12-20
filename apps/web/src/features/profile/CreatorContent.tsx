import { useCommunityEntries } from '@code-trainer/sdk'
import { RiverEntry } from '../community/RiverCards'

/** Independent chronological lists; no pins or duplicate renderings. */
export function CreatorContent({ username, section }: { username: string; section: 'media' | 'posts' }) {
  const query = useCommunityEntries({ authorUsername: username, profileSection: section, limit: section === 'posts' ? 12 : 6 })
  const seen = new Set<string>()
  const items = (query.data?.pages.flatMap((page) => page.items) ?? []).filter((item) => {
    if (seen.has(item.id)) return false
    seen.add(item.id)
    return true
  })
  const title = section === 'media' ? 'Videos' : 'Posts'
  if (!query.isLoading && !query.isError && !items.length && !query.hasNextPage) return null
  return <section className={`creator-content creator-content--${section}`} aria-label={title}>
    {section === 'media' ? <div className="creator-section-heading"><h2>Videos</h2></div> : null}
    {query.isLoading ? <p role="status">Loading {title.toLowerCase()}…</p> : null}
    {query.isError ? <p role="alert">Could not load {title.toLowerCase()}. <button type="button" className="river-text-button" onClick={() => void query.refetch()}>Try again</button></p> : null}
    <div className={section === 'media' ? 'creator-video-grid' : 'creator-posts'}>
      {items.map((item) => <div key={item.id} className="creator-entry"><RiverEntry entry={item} profileLayout /></div>)}
    </div>
    {query.hasNextPage ? <button type="button" className="creator-load-more" disabled={query.isFetchingNextPage} onClick={() => void query.fetchNextPage()}>{query.isFetchingNextPage ? 'Loading…' : 'Load more'}</button> : null}
  </section>
}
