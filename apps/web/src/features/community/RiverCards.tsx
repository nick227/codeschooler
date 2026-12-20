import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import {
  useCommunityEntry,
  useCurrentUser,
  useToggleCommunityLike,
  type CommunityEntrySummary,
} from '@code-trainer/sdk'
import { AvatarPill } from '../profile/AvatarPill'
import { CommunityComments } from './CommunityComments'
import { CommunityEntryManagement } from './CommunityEntryManagement'
import { PostBody } from './PostBody'
import { compactCount, relativeTime } from './riverFormat'

type Activity = NonNullable<CommunityEntrySummary['activity']>

const SHORT_POST_LIMIT = 200
const LONG_BODY_LIMIT = 480

/** Small for system rollups and short text-only notes; large for anything with a title, media, link or code. */
export function isSmallEntry(entry: CommunityEntrySummary): boolean {
  if (entry.kind === 'ACTIVITY') return true
  if (entry.kind !== 'POST') return false
  const body = entry.body ?? ''
  return !entry.title && entry.media.length === 0 && !entry.link
    && body.length <= SHORT_POST_LIMIT && !body.includes('\n') && !body.includes('`')
}

export function RiverEntry({ entry }: { entry: CommunityEntrySummary }) {
  if (entry.kind === 'ACTIVITY') return entry.activity ? <ActivityCard entry={entry} activity={entry.activity} /> : null
  return isSmallEntry(entry) ? <ShortPostCard entry={entry} /> : <LargeCard entry={entry} />
}

function Handle({ username }: { username: string | null | undefined }) {
  return username
    ? <Link className="river-handle" to={`/${username}`}>@{username}</Link>
    : <span className="river-handle">Learner</span>
}

function Time({ iso }: { iso: string }) {
  return <time className="river-time" dateTime={iso} title={new Date(iso).toLocaleString()}>{relativeTime(iso)}</time>
}

function activityVerb(activity: Activity): string {
  return activity.event === 'project_completed' ? 'completed' : 'solved'
}

function ActivityText({ activity }: { activity: Activity }): ReactNode {
  const subject = <Link className="river-subject" to={activity.subject.href}>{activity.subject.title}</Link>
  if (activity.event === 'knowledge_published') return <>New Knowledge lesson: {subject}</>
  const named = activity.actors
  const others = Math.max(0, activity.count - named.length)
  if (named.length === 0) {
    return <><span className="river-count">{compactCount(activity.count)}</span> {activity.count === 1 ? 'learner' : 'learners'} {activityVerb(activity)} {subject}</>
  }
  const names = named.map((actor, index) => (
    <span key={actor.username}>
      {index > 0 ? (index === named.length - 1 && others === 0 ? ' and ' : ', ') : null}
      <Handle username={actor.username} />
    </span>
  ))
  return (
    <>
      {names}
      {others > 0 ? <> and <span className="river-count">{compactCount(others)}</span> {others === 1 ? 'other' : 'others'}</> : null}
      {' '}{activityVerb(activity)} {subject}
    </>
  )
}

function ActivityCard({ entry, activity }: { entry: CommunityEntrySummary; activity: Activity }) {
  return (
    <article className="river-small" id={`entry-${entry.id}`} aria-label="Community activity">
      <span className="river-small__lead" aria-hidden="true">
        {activity.actors.length > 0
          ? <span className="river-avatars">{activity.actors.map((actor) => <AvatarPill key={actor.username} avatarKey={actor.avatarKey} name={actor.username} size={20} />)}</span>
          : <span className="river-glyph">{activity.event === 'knowledge_published' ? '✦' : '✓'}</span>}
      </span>
      <p className="river-small__text"><ActivityText activity={activity} /></p>
      <Time iso={entry.activityAt} />
    </article>
  )
}

function ShortPostCard({ entry }: { entry: CommunityEntrySummary }) {
  return (
    <article className="river-small" id={`entry-${entry.id}`}>
      <span className="river-small__lead" aria-hidden="true">
        <AvatarPill avatarKey={entry.author?.avatarKey} name={entry.author?.username ?? '?'} size={20} />
      </span>
      <p className="river-small__text"><Handle username={entry.author?.username} /> {entry.body}</p>
      <LikeButton entry={entry} compact />
      <Time iso={entry.createdAt} />
    </article>
  )
}

function LikeButton({ entry, compact = false }: { entry: CommunityEntrySummary; compact?: boolean }) {
  const currentUser = useCurrentUser()
  const like = useToggleCommunityLike()
  const disabledReason = !currentUser.data ? 'Sign in to like posts' : entry.author?.isOwner ? 'You cannot like your own post' : undefined
  return (
    <button
      type="button"
      className={`river-action river-like${compact ? ' river-like--compact' : ''}`}
      aria-pressed={entry.viewerHasLiked}
      aria-label={`${entry.viewerHasLiked ? 'Unlike' : 'Like'}; ${entry.likeCount} likes`}
      title={disabledReason}
      disabled={Boolean(disabledReason) || like.isPending}
      onClick={() => void like.mutateAsync({ entryId: entry.id, liked: !entry.viewerHasLiked })}
    >
      <span aria-hidden="true">♥</span> {compactCount(entry.likeCount)}
    </button>
  )
}

export function YouTubeEmbed({ videoId, title }: { videoId: string; title?: string }) {
  const [playing, setPlaying] = useState(false)
  return (
    <div className="river-video">
      {playing ? (
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0`}
          title={title ?? 'YouTube video'}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
        />
      ) : (
        <button type="button" className="river-video__poster" aria-label={`Play video${title ? `: ${title}` : ''}`} onClick={() => setPlaying(true)}>
          <img src={`https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`} alt="" loading="lazy" decoding="async" />
          <span className="river-video__play" aria-hidden="true" />
        </button>
      )}
    </div>
  )
}

function SolutionSnapshot({ entryId }: { entryId: string }) {
  const detail = useCommunityEntry(entryId)
  const [activePath, setActivePath] = useState<string | null>(null)
  const snapshot = detail.data?.snapshot
  if (detail.isLoading) return <p className="river-muted" role="status">Loading solution…</p>
  if (detail.isError) return <p className="river-muted" role="alert">This solution could not be loaded.</p>
  if (snapshot && 'source' in snapshot) return <pre className="community-solution-code"><code>{snapshot.source}</code></pre>
  if (snapshot && 'files' in snapshot) {
    const selected = snapshot.files.find((file) => file.path === activePath) ?? snapshot.files[0]
    if (!selected) return null
    return (
      <div className="community-project-snapshot">
        <label>
          File
          <select value={selected.path} onChange={(event) => setActivePath(event.target.value)}>
            {snapshot.files.map((file) => <option key={file.path} value={file.path}>{file.path}</option>)}
          </select>
        </label>
        <pre className="community-solution-code"><code>{selected.content}</code></pre>
      </div>
    )
  }
  return null
}

function LargeCard({ entry }: { entry: CommunityEntrySummary }) {
  const [expanded, setExpanded] = useState(false)
  const [showComments, setShowComments] = useState(false)
  const [showSolution, setShowSolution] = useState(false)
  const [shared, setShared] = useState(false)
  const body = entry.body ?? ''
  const isLong = body.length > LONG_BODY_LIMIT || body.split('\n').length > 6
  const isSolution = entry.kind !== 'POST'
  const title = entry.hasCustomTitle ? entry.title : null

  async function share() {
    const url = `${window.location.origin}/community#entry-${entry.id}`
    try {
      if (navigator.share) await navigator.share({ url, title: title ?? undefined })
      else {
        await navigator.clipboard.writeText(url)
        setShared(true)
        window.setTimeout(() => setShared(false), 2000)
      }
    } catch {
      // Dismissed share sheets are not errors.
    }
  }

  return (
    <article className="river-card" id={`entry-${entry.id}`}>
      <header className="river-card__header">
        {entry.author?.username
          ? <Link to={`/${entry.author.username}`} tabIndex={-1} aria-hidden="true"><AvatarPill avatarKey={entry.author.avatarKey} name={entry.author.username} size={32} /></Link>
          : <AvatarPill name="?" size={32} />}
        <Handle username={entry.author?.username} />
        <span className="river-dot" aria-hidden="true">·</span>
        <Time iso={entry.createdAt} />
        {isSolution ? <span className="river-tag">{entry.kind === 'PROJECT_SOLUTION' ? 'Project' : 'Challenge'}</span> : null}
      </header>

      {title ? <h2 className="river-card__title">{title}</h2> : null}
      {body ? (
        <>
          <PostBody text={body} className={`river-card__body${isLong && !expanded ? ' is-clamped' : ''}`} />
          {isLong ? (
            <button type="button" className="river-text-button" aria-expanded={expanded} onClick={() => setExpanded((value) => !value)}>
              {expanded ? 'Show less' : 'Read more'}
            </button>
          ) : null}
        </>
      ) : null}

      {entry.media.map((item) => item.type === 'youtube' && item.videoId
        ? <YouTubeEmbed key={item.videoId} videoId={item.videoId} title={title ?? undefined} />
        : null)}

      {entry.link ? (
        <Link className="river-link" to={entry.link.href}>
          <span className="river-link__kind">{entry.link.kind === 'knowledge' ? 'Knowledge' : entry.link.kind === 'project' ? 'Project' : 'Challenge'}</span>
          <span className="river-link__title">{entry.link.title}</span>
          <span aria-hidden="true">→</span>
        </Link>
      ) : null}

      {isSolution ? (
        showSolution
          ? <SolutionSnapshot entryId={entry.id} />
          : <button type="button" className="river-text-button" onClick={() => setShowSolution(true)}>
            {entry.kind === 'PROJECT_SOLUTION' ? 'View project files' : 'View solution'}
          </button>
      ) : null}

      <footer className="river-card__footer">
        <LikeButton entry={entry} />
        <button
          type="button"
          className="river-action"
          aria-expanded={showComments}
          aria-label={`${entry.commentCount} comments`}
          onClick={() => setShowComments((value) => !value)}
        >
          <span aria-hidden="true">💬</span> {compactCount(entry.commentCount)}
        </button>
        <button type="button" className="river-action river-share" onClick={() => void share()}>
          {shared ? 'Link copied' : 'Share'}
        </button>
      </footer>
      {entry.author?.isOwner && isSolution ? <CommunityEntryManagement entry={entry} /> : null}
      {showComments ? (
        <CommunityComments entryId={entry.id} commentCount={entry.commentCount} canModerate={entry.author?.isOwner} initiallyOpen hideToggle />
      ) : null}
    </article>
  )
}
