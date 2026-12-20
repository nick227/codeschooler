import { Link } from 'react-router-dom'
import { useCurrentUser, useToggleFollow } from '@code-trainer/sdk'

/** Follower counts for everyone; a Follow button for signed-in visitors who are not the owner. */
export function FollowControls({ username, followerCount, followingCount, isFollowing, isOwner, showCounts = true }: {
  username: string
  followerCount: number
  followingCount: number
  isFollowing: boolean
  isOwner: boolean
  showCounts?: boolean
}) {
  const currentUser = useCurrentUser()
  const toggle = useToggleFollow()
  return (
    <div className="follow-controls">
      {showCounts ? <FollowCounts followerCount={followerCount} followingCount={followingCount} /> : null}
      {isOwner ? null : currentUser.data ? (
        <button
          type="button"
          className={isFollowing ? 'secondary-button follow-button' : 'primary-button follow-button'}
          aria-pressed={isFollowing}
          disabled={toggle.isPending}
          onClick={() => void toggle.mutateAsync({ username, following: !isFollowing })}
        >
          {isFollowing ? 'Following' : 'Follow'}
        </button>
      ) : (
        <Link className="primary-button follow-button" to="/profile">Follow</Link>
      )}
      {toggle.isError ? <p className="follow-error" role="alert">{toggle.error instanceof Error ? toggle.error.message : 'Could not update follow'}</p> : null}
    </div>
  )
}

export function FollowCounts({ followerCount, followingCount }: { followerCount: number; followingCount: number }) {
  return (<p className="follow-counts">
        <span><strong>{followerCount}</strong> {followerCount === 1 ? 'follower' : 'followers'}</span>
        <span><strong>{followingCount}</strong> following</span>
      </p>)
}
