import { useCommunityEntries, useCommunityEntry, useUpdateProfile, type CommunityEntrySummary } from '@code-trainer/sdk'
import { RiverEntry } from '../community/RiverCards'

export function entryTitle(entry: CommunityEntrySummary) {
  return (entry.hasCustomTitle ? entry.title : entry.link?.title) || entry.body?.split('\n')[0]?.slice(0, 100) || (entry.media.some((item) => item.type === 'youtube') ? 'Video' : 'Post')
}

function FeatureAction({ entryId, featured = false }: { entryId: string; featured?: boolean }) {
  const update = useUpdateProfile()
  return <div className="creator-feature-action">
    <button type="button" className="river-text-button" disabled={update.isPending} onClick={() => void update.mutateAsync({ featuredEntryId: featured ? null : entryId }).catch(() => {})}>{featured ? 'Unfeature' : 'Feature'}</button>
    {update.isError ? <p role="alert">Could not update featured work. Please try again.</p> : null}
  </div>
}

/** Independent cursors; each published entry belongs to exactly one profile section. */
export function CreatorContent({ username, section, featuredEntryId, owner }: {
  username: string; section: 'media' | 'posts'; featuredEntryId: string | null; owner: boolean
}) {
  const query = useCommunityEntries({ authorUsername: username, profileSection: section, limit: section === 'posts' ? 12 : 6 })
  const featured = useCommunityEntry(featuredEntryId ?? undefined)
  const all = query.data?.pages.flatMap((page) => page.items) ?? []
  const pin = featured.data
  const pinSection = pin ? pin.kind !== 'POST' ? 'created' : pin.media.some((media) => media.type === 'youtube') ? 'media' : 'posts' : null
  const ordered = pin && pinSection === section ? [pin, ...all] : all
  const seen = new Set<string>()
  const items = ordered.filter((item) => { if (seen.has(item.id)) return false; seen.add(item.id); return true })
  const title = section === 'media' ? 'Videos' : 'Posts'
  if (!query.isLoading && !query.isError && !items.length && !query.hasNextPage) return null
  return <section className={`creator-content creator-content--${section}`} aria-label={title}>
    <div className="creator-section-heading"><h2>{title}</h2></div>
    {query.isLoading ? <p role="status">Loading {title.toLowerCase()}…</p> : null}
    {query.isError ? <p role="alert">Could not load {title.toLowerCase()}. <button type="button" className="river-text-button" onClick={() => void query.refetch()}>Try again</button></p> : null}
    <div className={section === 'media' ? 'creator-video-grid' : 'creator-posts'}>
      {items.map((item) => <div key={item.id} className="creator-entry">
        {item.id === featuredEntryId ? <span className="profile-featured-label">Featured</span> : null}
        <RiverEntry entry={item} profileLayout />
        {owner ? <FeatureAction entryId={item.id} featured={item.id === featuredEntryId} /> : null}
      </div>)}
    </div>
    {query.hasNextPage ? <button type="button" className="creator-load-more" disabled={query.isFetchingNextPage} onClick={() => void query.fetchNextPage()}>{query.isFetchingNextPage ? 'Loading…' : 'Load more'}</button> : null}
  </section>
}

/** Only an explicitly featured solution appears; completion history stays in the stats. */
export function FeaturedSolution({ entryId, owner }: { entryId: string; owner: boolean }) {
  const query = useCommunityEntry(entryId)
  const entry = query.data
  if (!entry || (entry.kind !== 'CHALLENGE_SOLUTION' && entry.kind !== 'PROJECT_SOLUTION')) return null
  return <section className="profile-featured-solution" aria-label="Featured solution">
    <div className="creator-section-heading"><h2>Featured solution</h2>{owner ? <FeatureAction entryId={entry.id} featured /> : null}</div>
    <RiverEntry entry={{ ...entry, title: entryTitle(entry), hasCustomTitle: true }} profileLayout />
  </section>
}
