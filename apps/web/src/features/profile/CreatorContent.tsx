import { useState } from 'react'
import { useCommunityEntries, useCommunityEntry, useUpdateProfile, type CommunityEntrySummary } from '@code-trainer/sdk'
import { RiverEntry } from '../community/RiverCards'

export function entryTitle(entry: CommunityEntrySummary) {
  return (entry.hasCustomTitle ? entry.title : entry.link?.title) || entry.body?.split('\n')[0]?.slice(0, 100) || (entry.media.some((item) => item.type === 'youtube') ? 'Video' : 'Image')
}

function FeatureAction({ entryId, featured = false }: { entryId: string; featured?: boolean }) {
  const update = useUpdateProfile()
  return <div className="creator-feature-action">
    <button type="button" className="river-text-button" disabled={update.isPending} onClick={() => void update.mutateAsync({ featuredEntryId: featured ? null : entryId }).catch(() => {})}>{featured ? 'Unfeature' : 'Feature'}</button>
    {update.isError ? <p role="alert">Could not update featured work. Please try again.</p> : null}
  </div>
}

/** Each section owns its cursor; older media stays discoverable regardless of post volume. */
export function CreatorContent({ username, section, featuredEntryId, owner }: {
  username: string; section: 'media' | 'created' | 'posts'; featuredEntryId: string | null; owner: boolean
}) {
  const query = useCommunityEntries({ authorUsername: username, profileSection: section, limit: section === 'posts' ? 12 : 6 })
  const featured = useCommunityEntry(featuredEntryId ?? undefined)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const all = query.data?.pages.flatMap((page) => page.items) ?? []
  const pin = featured.data
  const pinSection = pin ? pin.kind !== 'POST' ? 'created' : pin.media.length ? 'media' : 'posts' : null
  const ordered = pin && pinSection === section ? [pin, ...all] : all
  const items = [...new Map(ordered.map((item) => [item.id, item])).values()]
  const selected = items.find((item) => item.id === selectedId)
  const title = section === 'media' ? 'Media' : section === 'created' ? 'Solutions' : 'Posts'
  if (!query.isLoading && !query.isError && !items.length && !query.hasNextPage) return null
  return <section className={`creator-content creator-content--${section}`} aria-label={title}>
    <div className="creator-section-heading"><h2>{title}</h2></div>
    {query.isLoading ? <p role="status">Loading {title.toLowerCase()}…</p> : null}
    {query.isError ? <p role="alert">Could not load {title.toLowerCase()}. <button type="button" className="river-text-button" onClick={() => void query.refetch()}>Try again</button></p> : null}
    {section === 'media' ? <>
      <div className="creator-media-strip">
        {items.map((item) => {
          const media = item.media[0]
          return <div className="creator-media-tile" key={item.id}>
            <button type="button" aria-expanded={selectedId === item.id} onClick={() => setSelectedId(selectedId === item.id ? null : item.id)}>
              <span className="creator-thumbnail">
                {media ? <img src={media.type === 'youtube' ? `https://i.ytimg.com/vi/${media.videoId}/hqdefault.jpg` : media.url} loading="lazy" referrerPolicy="no-referrer" alt="" /> : null}
                {media?.type === 'youtube' ? <span className="creator-play" aria-hidden="true">▶</span> : null}
              </span>
              <strong>{entryTitle(item)}</strong>{item.id === featuredEntryId ? <span className="profile-featured-label">Featured</span> : null}<span className="creator-media-type">{media?.type === 'youtube' ? 'Video' : 'Image'}</span>
            </button>
            {owner ? <FeatureAction entryId={item.id} featured={item.id === featuredEntryId} /> : null}
          </div>
        })}
      </div>
      {selected ? <RiverEntry key={selected.id} entry={selected} /> : null}
    </> : <div className={section === 'created' ? 'creator-work-grid' : 'creator-posts'}>
      {items.map((item) => <div key={item.id} className="creator-entry">
        <>{item.id === featuredEntryId ? <span className="profile-featured-label">Featured</span> : null}</>
        <RiverEntry entry={section === 'created' ? { ...item, title: entryTitle(item), hasCustomTitle: true } : item} />
        {owner ? <FeatureAction entryId={item.id} featured={item.id === featuredEntryId} /> : null}
      </div>)}
    </div>}
    {query.hasNextPage ? <button type="button" className="creator-load-more" disabled={query.isFetchingNextPage} onClick={() => void query.fetchNextPage()}>{query.isFetchingNextPage ? 'Loading…' : `More ${title.toLowerCase()}`}</button> : null}
  </section>
}
