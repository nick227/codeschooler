import { useState } from 'react'
import { useCommunityEntries, type CommunityEntryKind, type CommunityEntrySummary } from '@code-trainer/sdk'
import { CommunityEntryRow } from './CommunityEntryRow'

type EntryFilter = 'all' | 'unique'

export function CommunityPanel({ challengeId, curriculumId = challengeId, kind = 'CHALLENGE_SOLUTION', onSelectEntry, selectedEntryId }: {
  challengeId?: string
  curriculumId?: string
  kind?: Extract<CommunityEntryKind, 'CHALLENGE_SOLUTION' | 'PROJECT_SOLUTION'>
  onSelectEntry: (entry: CommunityEntrySummary) => void
  selectedEntryId?: string
}) {
  const [filter, setFilter] = useState<EntryFilter>('all')
  const entries = useCommunityEntries({
    kind,
    curriculumId,
    limit: 20,
    ...(filter === 'unique' ? { matchesReference: false } : {}),
  })
  const items = entries.data?.pages.flatMap((page) => page.items) ?? []

  return (
    <section className="community-panel" aria-label="Community solutions">
      <header className="community-panel-header">
        <div className="community-entry-filter" role="group" aria-label="Filter solutions">
          <button type="button" aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>All</button>
          <button type="button" aria-pressed={filter === 'unique'} onClick={() => setFilter('unique')}>Unique</button>
        </div>
      </header>

      {entries.isLoading ? <p role="status">Loading community solutions…</p> : null}
      {entries.isError ? (
        <div role="alert">
          <p>Community solutions could not be loaded.</p>
          <button type="button" onClick={() => void entries.refetch()}>Try again</button>
        </div>
      ) : null}
      {!entries.isLoading && !entries.isError && items.length === 0 ? (
        <p className="community-empty-state">No shared solutions yet.</p>
      ) : null}

      <div className="community-solution-list" aria-label="Shared solutions">
        {items.map((entry) => (
          <CommunityEntryRow
            key={entry.id}
            entry={entry}
            selected={entry.id === selectedEntryId}
            onSelect={() => onSelectEntry(entry)}
          />
        ))}
      </div>
      {entries.hasNextPage ? (
        <button
          type="button"
          className="community-load-more"
          disabled={entries.isFetchingNextPage}
          onClick={() => void entries.fetchNextPage()}
        >
          {entries.isFetchingNextPage ? 'Loading…' : 'Load more'}
        </button>
      ) : null}
    </section>
  )
}
