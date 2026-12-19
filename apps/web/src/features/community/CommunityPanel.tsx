import { useState } from 'react'
import { useCommunityEntries } from '@code-trainer/sdk'
import type { CommunityEntryKind } from '@code-trainer/sdk'
import { CommunityEntryCard } from './CommunityEntryCard'

export function CommunityPanel({ challengeId, curriculumId = challengeId, kind = 'CHALLENGE_SOLUTION', completed }: {
  challengeId?: string
  curriculumId?: string
  kind?: Extract<CommunityEntryKind, 'CHALLENGE_SOLUTION' | 'PROJECT_SOLUTION'>
  completed: boolean
}) {
  const [sort, setSort] = useState<'recent' | 'top'>('recent')
  const [showReferences, setShowReferences] = useState(false)
  const entries = useCommunityEntries({ kind, curriculumId, matchesReference: false, sort, limit: 50 })
  const referenceEntries = useCommunityEntries({ kind, curriculumId, matchesReference: true, sort, limit: 50 })
  const items = entries.data?.pages.flatMap((page) => page.items) ?? []
  const references = referenceEntries.data?.pages.flatMap((page) => page.items) ?? []
  const referenceCount = referenceEntries.data?.pages[0]?.totalCount ?? references.length
  const isLoading = entries.isLoading || referenceEntries.isLoading
  const isError = entries.isError || referenceEntries.isError

  return (
    <section className="community-panel" aria-label="Community solutions">
      <header className="community-panel-header">
        <div>
          <h2>Community solutions</h2>
          <p>Browse solutions shared by other learners.</p>
        </div>
        <label>
          Sort
          <select value={sort} onChange={(event) => setSort(event.target.value as 'recent' | 'top')}>
            <option value="recent">Newest</option>
            <option value="top">Most liked</option>
          </select>
        </label>
      </header>

      {isLoading ? <p role="status">Loading community solutions…</p> : null}
      {isError ? (
        <div role="alert">
          <p>Community solutions could not be loaded.</p>
          <button type="button" onClick={() => { void entries.refetch(); void referenceEntries.refetch() }}>Try again</button>
        </div>
      ) : null}
      {!isLoading && !isError && items.length === 0 && referenceCount === 0 ? (
        <p className="community-empty-state">No community solutions have been shared for this challenge yet.</p>
      ) : null}

      <div className="community-solution-list">
        {items.map((entry) => <CommunityEntryCard key={entry.id} entry={entry} completed={completed} />)}
      </div>
      {referenceCount ? (
        <section className="community-reference-group">
          <button
            type="button"
            aria-expanded={showReferences}
            onClick={() => setShowReferences((value) => !value)}
          >
            {referenceCount} {referenceCount === 1 ? 'learner matched' : 'learners matched'} the reference solution
          </button>
          {showReferences ? (
            <>
              <div className="community-solution-list">
                {references.map((entry) => <CommunityEntryCard key={entry.id} entry={entry} completed={completed} />)}
              </div>
              {referenceEntries.hasNextPage ? (
                <button type="button" disabled={referenceEntries.isFetchingNextPage} onClick={() => void referenceEntries.fetchNextPage()}>
                  {referenceEntries.isFetchingNextPage ? 'Loading…' : 'Load more reference solutions'}
                </button>
              ) : null}
            </>
          ) : null}
        </section>
      ) : null}
      {entries.hasNextPage ? (
        <button type="button" disabled={entries.isFetchingNextPage} onClick={() => void entries.fetchNextPage()}>
          {entries.isFetchingNextPage ? 'Loading…' : 'Load more solutions'}
        </button>
      ) : null}
    </section>
  )
}
