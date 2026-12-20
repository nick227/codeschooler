import { useState } from 'react'
import { useUpdateCommunityEntry, useUpdateProfile, type CommunityEntrySummary } from '@code-trainer/sdk'

export function CommunityEntryManagement({ entry, compact = false }: { entry: CommunityEntrySummary; compact?: boolean }) {
  const [editing, setEditing] = useState(false)
  const [title, setTitle] = useState(entry.hasCustomTitle ? entry.title ?? '' : '')
  const [error, setError] = useState<string | null>(null)
  const update = useUpdateCommunityEntry()
  const profile = useUpdateProfile()

  async function saveTitle() {
    setError(null)
    if (entry.kind === 'POST' && !title.trim()) {
      setError('Posts must keep a title')
      return
    }
    try {
      await update.mutateAsync({ entryId: entry.id, body: { title: title.trim() || null } })
      setEditing(false)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not update this entry')
    }
  }

  async function togglePublished() {
    setError(null)
    try {
      await update.mutateAsync({ entryId: entry.id, body: { isPublished: !entry.isPublished } })
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not update this entry')
    }
  }

  return (
    <div className="community-entry-management">
      {editing ? (
        <form onSubmit={(event) => { event.preventDefault(); void saveTitle() }}>
          <label>
            Custom title
            <input
              value={title}
              maxLength={120}
              required={entry.kind === 'POST'}
              placeholder={entry.kind === 'POST' ? 'Add a title' : 'Use the generated title'}
              onChange={(event) => setTitle(event.target.value)}
            />
          </label>
          <button type="submit" disabled={update.isPending}>Save title</button>
          <button type="button" disabled={update.isPending} onClick={() => setEditing(false)}>Cancel</button>
        </form>
      ) : (
        <>
          <button type="button" onClick={() => { setTitle(entry.hasCustomTitle ? entry.title ?? '' : ''); setEditing(true) }}>
            {compact ? 'Rename' : entry.hasCustomTitle ? 'Edit title' : 'Add title'}
          </button>
          {entry.kind !== 'POST' && entry.isPublished && !compact ? <button type="button" disabled={profile.isPending} onClick={() => void profile.mutateAsync({ featuredEntryId: entry.id }).catch((reason) => setError(reason instanceof Error ? reason.message : 'Could not feature solution'))}>Feature on profile</button> : null}
          <button type="button" disabled={update.isPending} onClick={() => void togglePublished()}>
            {entry.isPublished ? 'Unpublish' : 'Republish'}
          </button>
        </>
      )}
      {error ? <p role="alert">{error}</p> : null}
    </div>
  )
}
