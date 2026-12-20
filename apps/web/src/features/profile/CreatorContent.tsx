import { useState } from 'react'
import { useCommunityEntries, useCommunityEntry, useUpdateProfile, type CommunityEntrySummary } from '@code-trainer/sdk'
import { RiverEntry } from '../community/RiverCards'

export function entryTitle(entry: CommunityEntrySummary) {
  return (entry.hasCustomTitle ? entry.title : entry.link?.title) || entry.body?.split('\n')[0]?.slice(0, 100) || (entry.media.some((item) => item.type === 'youtube') ? 'Video walkthrough' : 'From the studio')
}

function FeatureAction({ entryId, featured = false }: { entryId: string; featured?: boolean }) {
  const update = useUpdateProfile()
  return <div className="creator-feature-action">
    <button type="button" className="river-text-button" disabled={update.isPending} onClick={() => void update.mutateAsync({ featuredEntryId: featured ? null : entryId }).catch(() => {})}>{featured ? 'Remove from featured' : 'Feature on profile'}</button>
    {update.isError ? <p role="alert">Could not update featured work. Please try again.</p> : null}
  </div>
}

export function FeaturedWork({ entryId, owner }: { entryId: string; owner: boolean }) {
  const entry = useCommunityEntry(entryId)
  if (entry.isLoading) return <p role="status">Loading featured work…</p>
  if (entry.isError) return <p role="alert">Featured work could not be loaded. <button type="button" className="river-text-button" onClick={() => void entry.refetch()}>Try again</button></p>
  if (!entry.data) return null
  const item = entry.data
  return <section className="creator-featured" aria-label="Featured work">
    <div className="creator-section-heading"><h2>Featured work</h2>{owner ? <FeatureAction entryId={entryId} featured /> : null}</div>
    <RiverEntry entry={{ ...item, title: entryTitle(item), hasCustomTitle: true }} />
  </section>
}

/** Each section owns its cursor; older media stays discoverable regardless of post volume. */
export function CreatorContent({ username, section, featuredEntryId, owner }: {
  username: string; section: 'media' | 'created' | 'posts'; featuredEntryId: string | null; owner: boolean
}) {
  const query = useCommunityEntries({ authorUsername: username, profileSection: section, limit: section === 'posts' ? 12 : 6 })
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const all = query.data?.pages.flatMap((page) => page.items) ?? []
  const items = [...new Map(all.filter((item) => item.id !== featuredEntryId).map((item) => [item.id, item])).values()]
  const selected = items.find((item) => item.id === selectedId)
  const title = section === 'media' ? 'Videos & resources' : section === 'created' ? 'Created work' : 'Posts'
  if (!query.isLoading && !query.isError && !items.length && !query.hasNextPage) return null
  return <section className={`creator-content creator-content--${section}`} aria-label={title}>
    <div className="creator-section-heading"><h2>{title}</h2>{section === 'created' ? <span>Ideas, put into practice</span> : null}</div>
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
              <strong>{entryTitle(item)}</strong><span className="creator-media-type">{media?.type === 'youtube' ? 'Video walkthrough' : 'Image post'}</span>
            </button>
            {owner ? <FeatureAction entryId={item.id} /> : null}
          </div>
        })}
      </div>
      {selected ? <RiverEntry key={selected.id} entry={selected} /> : null}
    </> : <div className={section === 'created' ? 'creator-work-grid' : 'creator-posts'}>
      {items.map((item) => <div key={item.id} className="creator-entry">
        <RiverEntry entry={section === 'created' ? { ...item, title: entryTitle(item), hasCustomTitle: true } : item} />
        {owner ? <FeatureAction entryId={item.id} /> : null}
      </div>)}
    </div>}
    {query.hasNextPage ? <button type="button" className="creator-load-more" disabled={query.isFetchingNextPage} onClick={() => void query.fetchNextPage()}>{query.isFetchingNextPage ? 'Loading…' : `More ${title.toLowerCase()}`}</button> : null}
  </section>
}
