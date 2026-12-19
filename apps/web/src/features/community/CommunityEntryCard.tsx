import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  useCommunityEntry,
  useCurrentUser,
  useToggleCommunityLike,
  type CommunityEntrySummary,
} from '@code-trainer/sdk'
import { CommunityComments } from './CommunityComments'
import { CommunityEntryManagement } from './CommunityEntryManagement'

export function CommunityEntryCard({ entry, completed = false }: {
  entry: CommunityEntrySummary
  completed?: boolean
}) {
  const [showSnapshot, setShowSnapshot] = useState(false)
  const [activePath, setActivePath] = useState<string | null>(null)
  const currentUser = useCurrentUser()
  const detail = useCommunityEntry(entry.id, showSnapshot)
  const like = useToggleCommunityLike()
  const snapshot = detail.data?.snapshot
  const source = snapshot && 'source' in snapshot ? snapshot.source : null
  const files = snapshot && 'files' in snapshot ? snapshot.files : null
  const selectedFile = files?.find((file) => file.path === activePath) ?? files?.[0]
  const author = entry.author.username ? `@${entry.author.username}` : 'Learner'

  return (
    <article className={`community-entry-card community-entry-card--${entry.kind.toLowerCase()}`}>
      <header className="community-entry-card__header">
        <div>
          <p className="community-entry-card__kind">
            {entry.kind === 'POST' ? 'Community note' : entry.kind === 'PROJECT_SOLUTION' ? 'Project solution' : 'Challenge solution'}
          </p>
          <h2>{entry.title ?? 'Community contribution'}</h2>
          <p className="community-entry-byline">
            {author} · <time dateTime={entry.createdAt}>{new Date(entry.createdAt).toLocaleDateString()}</time>
            {entry.matchesReference ? ' · Reference solution' : ''}
          </p>
        </div>
        <button
          type="button"
          className="community-like-button"
          aria-pressed={entry.viewerHasLiked}
          disabled={!currentUser.data || entry.author.isOwner || like.isPending}
          title={!currentUser.data ? 'Sign in to like entries' : entry.author.isOwner ? 'You cannot like your own entry' : undefined}
          onClick={() => void like.mutateAsync({ entryId: entry.id, liked: !entry.viewerHasLiked })}
        >
          {entry.viewerHasLiked ? 'Liked' : 'Like'} · {entry.likeCount}
        </button>
      </header>

      {entry.kind === 'POST' ? (
        <p className="community-entry-card__post">{entry.body}</p>
      ) : (
        <>
          {showSnapshot ? (
            detail.isLoading ? <p role="status">Loading solution…</p>
              : detail.isError ? (
                <p role="alert">
                  This solution could not be loaded.{' '}
                  <button type="button" onClick={() => void detail.refetch()}>Try again</button>
                </p>
              )
                : source !== null
                  ? <pre className="community-solution-code"><code>{source}</code></pre>
                  : selectedFile
                    ? (
                      <div className="community-project-snapshot">
                        <label>
                          File
                          <select value={selectedFile.path} onChange={(event) => setActivePath(event.target.value)}>
                            {files?.map((file) => <option key={file.path} value={file.path}>{file.path}</option>)}
                          </select>
                        </label>
                        <pre className="community-solution-code"><code>{selectedFile.content}</code></pre>
                      </div>
                    )
                    : <p role="alert">This entry has no solution snapshot.</p>
          ) : (
            <button type="button" className="community-reveal-button" onClick={() => setShowSnapshot(true)}>
              {entry.kind === 'PROJECT_SOLUTION'
                ? completed ? 'View project files' : 'Reveal project files'
                : completed ? 'View solution' : 'Reveal solution'}
            </button>
          )}
        </>
      )}

      {!currentUser.data ? <p><Link to="/profile">Sign in</Link> to like and comment.</p> : null}
      {entry.author.isOwner ? <CommunityEntryManagement entry={entry} /> : null}
      <CommunityComments entryId={entry.id} commentCount={entry.commentCount} canModerate={entry.author.isOwner} />
    </article>
  )
}
