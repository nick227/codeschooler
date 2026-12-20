import { Link } from 'react-router-dom'
import { useCurrentUser, useToggleCommunityLike, type CommunityEntrySummary } from '@code-trainer/sdk'
import { CommunityEntryManagement } from './CommunityEntryManagement'

export function CommunityEntryRow({ entry, selected, onSelect }: {
  entry: CommunityEntrySummary
  selected: boolean
  onSelect: () => void
}) {
  const like = useToggleCommunityLike()
  const currentUser = useCurrentUser()
  const username = entry.author?.username
  const author = username ? `@${username}` : 'Learner'

  return (
    <article className={`community-entry-row${selected ? ' is-selected' : ''}`}>
      <button
        type="button"
        className="community-entry-row__select"
        aria-label={`View solution by ${author}`}
        aria-current={selected ? 'true' : undefined}
        onClick={onSelect}
      />
      <div className="community-entry-row__content">
        <div className="community-entry-row__primary">
          {username ? <Link className="community-entry-row__author" to={`/${username}`}>{author}</Link> : <span>{author}</span>}
          {entry.hasCustomTitle && entry.title ? <span className="community-entry-row__title">{entry.title}</span> : null}
          {entry.matchesReference ? <span className="community-entry-row__reference">Reference</span> : null}
          <div className="community-entry-row__metrics">
            <button
              type="button"
              className="community-entry-row__like"
              aria-label={`${entry.viewerHasLiked ? 'Unlike' : 'Like'} ${author}'s solution; ${entry.likeCount} likes`}
              aria-pressed={entry.viewerHasLiked}
              disabled={!currentUser.data || entry.author?.isOwner || like.isPending}
              title={!currentUser.data ? 'Sign in to like entries' : entry.author?.isOwner ? 'You cannot like your own entry' : undefined}
              onClick={() => void like.mutateAsync({ entryId: entry.id, liked: !entry.viewerHasLiked })}
            >
              <span aria-hidden="true">♥</span> {entry.likeCount}
            </button>
            <span className="community-entry-row__comments" aria-label={`${entry.commentCount} comments`}>
              <span aria-hidden="true">💬</span> {entry.commentCount}
            </span>
            <time dateTime={entry.createdAt}>
              {new Date(entry.createdAt).toLocaleDateString('en-US', { month: '2-digit', day: '2-digit' })}
            </time>
          </div>
        </div>
        {entry.author?.isOwner ? (
          <div className="community-entry-row__owner-actions">
            <CommunityEntryManagement entry={entry} compact />
          </div>
        ) : null}
        {like.isError ? <p className="community-entry-row__error" role="alert">Your like could not be saved.</p> : null}
      </div>
    </article>
  )
}
