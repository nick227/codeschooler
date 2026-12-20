import { useState } from 'react'
import { useCommunityEntries, useCurrentUser, type CommunityEntryKind, type CommunityEntrySummary } from '@code-trainer/sdk'
import { CommunityEntryRow } from './CommunityEntryRow'

type EntrySort = 'recent' | 'top' | 'comments' | 'mine'

export function CommunityPanel({ challengeId, curriculumId = challengeId, kind = 'CHALLENGE_SOLUTION', onSelectEntry, selectedEntryId }: {
  challengeId?: string
  curriculumId?: string
  kind?: Extract<CommunityEntryKind, 'CHALLENGE_SOLUTION' | 'PROJECT_SOLUTION'>
  onSelectEntry: (entry: CommunityEntrySummary) => void
  selectedEntryId?: string
}) {
  const currentUser = useCurrentUser()
  const [selection, setSelection] = useState<EntrySort>('recent')
  const sort = selection === 'mine' && !currentUser.data ? 'recent' : selection
  const entries = useCommunityEntries({
    kind,
    curriculumId,
    limit: 20,
    sort,
  })
  const items = entries.data?.pages.flatMap((page) => page.items) ?? []

  return (
    <section className="community-panel" aria-label="Community solutions">
      <header className="community-panel-header">
        <select
          className="community-entry-sort"
          aria-label="Sort community solutions"
          value={sort}
          onChange={(event) => setSelection(event.target.value as EntrySort)}
        >
          <option value="recent">Newest</option>
          <option value="top">Most liked</option>
          <option value="comments">Most commented</option>
          {currentUser.data ? <option value="mine">Mine</option> : null}
        </select>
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
