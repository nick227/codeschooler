import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import {
  useCommunityEntry,
  useCurrentUser,
  useDeleteCommunityEntry,
  useToggleCommunityLike,
  type CommunityEntrySummary,
} from '@code-trainer/sdk'
import { AvatarPill } from '../profile/AvatarPill'
import { CodeExcerpt } from './CodeExcerpt'
import { CommunityComments } from './CommunityComments'
import { CommunityEntryManagement } from './CommunityEntryManagement'
import { PostBody } from './PostBody'
import { compactCount, relativeTime, parsePostSegments } from './riverFormat'

type Activity = NonNullable<CommunityEntrySummary['activity']>
type LinkKind = 'challenge' | 'project' | 'knowledge' | 'interview'

const KIND_GLYPH: Record<LinkKind, string> = { challenge: '</>', project: '◆', knowledge: '✦', interview: '?' }
const KIND_LABEL: Record<LinkKind, string> = { challenge: 'Challenge', project: 'Project', knowledge: 'Read', interview: 'Interview' }

/** A small tinted tile that tells challenges, projects and reads apart without words. */
export function KindTile({ kind, size = 24 }: { kind: LinkKind; size?: number }) {
  return (
    <span className={`river-kind river-kind--${kind}`} style={{ width: size, height: size }} aria-hidden="true">
      {KIND_GLYPH[kind]}
    </span>
  )
}

const LONG_BODY_LIMIT = 480

type Media = CommunityEntrySummary['media'][number]

/** System activity is a one-line row; every person's post is a full card, the same one the composer shows. */
export function RiverEntry({ entry, pending = false, profileLayout = false }: { entry: CommunityEntrySummary; pending?: boolean; profileLayout?: boolean }) {
  if (entry.kind === 'ACTIVITY') {
    if (entry.announcement) return <AnnouncementCard entry={entry} announcement={entry.announcement} />
    return entry.activity ? <ActivityCard entry={entry} activity={entry.activity} /> : null
  }
  return <LargeCard entry={entry} pending={pending} profileLayout={profileLayout} />
}

/** Inline media for cards and the composer; `onRemove` adds a remove button to each item. */
export function MediaList({ media, title, onRemove }: { media: Media[]; title?: string; onRemove?: (url: string) => void }) {
  if (media.length === 0) return null
  const images = media.filter((item) => item.type === 'image')
  const videos = media.filter((item) => item.type === 'youtube' && item.videoId)
  const remove = (item: Media) => onRemove ? (
    <button type="button" className="river-media__remove" aria-label={`Remove ${item.type === 'image' ? 'image' : 'video'}`} onClick={() => onRemove(item.url)}>×</button>
  ) : null
  return (
    <div className="river-media">
      {videos.map((item) => (
        <div key={item.url} className="river-media__item">
          <YouTubeEmbed videoId={item.videoId!} title={title} />
          {remove(item)}
        </div>
      ))}
      {images.length > 0 ? (
        <div className={`river-images river-images--${Math.min(images.length, 4)}`}>
          {images.map((item) => (
            <div key={item.url} className="river-media__item river-image">
              <img src={item.url} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" />
              {remove(item)}
            </div>
          ))}
        </div>
      ) : null}
    </div>
  )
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
  return activity.event === 'project_completed' ? 'shipped' : 'solved'
}

function ActivityText({ activity }: { activity: Activity }): ReactNode {
  const subject = <Link className="river-subject" to={activity.subject.href}>{activity.subject.title}</Link>
  if (activity.event === 'knowledge_published') return <>New read: {subject}</>
  const named = activity.actors
  const others = Math.max(0, activity.count - named.length)
  if (named.length === 0) {
    return <><span className="river-count">{compactCount(activity.count)}</span> {activity.count === 1 ? 'dev' : 'devs'} {activityVerb(activity)} {subject}</>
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

type Announcement = NonNullable<CommunityEntrySummary['announcement']>

/** An official note: the same white card as posts, marked by a dark left edge and the site name. */
function AnnouncementCard({ entry, announcement }: { entry: CommunityEntrySummary; announcement: Announcement }) {
  return (
    <article className="river-announcement" id={`entry-${entry.id}`} aria-label={`Announcement: ${announcement.title}`}>
      <header className="river-announcement__header">
        <span className="river-announcement__source">codeschooler</span>
        <span className="river-dot" aria-hidden="true">·</span>
        <Time iso={entry.activityAt} />
      </header>
      <h2 className="river-announcement__title">{announcement.title}</h2>
      <p className="river-announcement__body">{announcement.body}</p>
      {announcement.href ? <Link className="river-announcement__link" to={announcement.href}>{announcement.linkLabel} →</Link> : null}
    </article>
  )
}

function ActivityCard({ entry, activity }: { entry: CommunityEntrySummary; activity: Activity }) {
  return (
    <article className="river-small" id={`entry-${entry.id}`} aria-label="Community activity">
      <span className="river-small__lead" aria-hidden="true">
        {activity.actors.length > 0
          ? <span className="river-avatars">{activity.actors.map((actor) => <AvatarPill key={actor.username} avatarKey={actor.avatarKey} name={actor.username} size={24} />)}</span>
          : <KindTile kind={activity.subject.kind} />}
      </span>
      <p className="river-small__text"><ActivityText activity={activity} /></p>
      <Time iso={entry.activityAt} />
    </article>
  )
}

function LikeButton({ entry, pending = false }: { entry: CommunityEntrySummary; pending?: boolean }) {
  const currentUser = useCurrentUser()
  const like = useToggleCommunityLike()
  const disabledReason = pending ? 'Posting…' : !currentUser.data ? 'Sign in to like posts' : entry.author?.isOwner ? 'You cannot like your own post' : undefined
  return (
    <button
      type="button"
      className="river-action river-like"
      aria-pressed={entry.viewerHasLiked}
      aria-label={`${entry.viewerHasLiked ? 'Unlike' : 'Like'}; ${entry.likeCount} likes`}
      title={disabledReason}
      disabled={Boolean(disabledReason) || like.isPending}
      onClick={() => like.mutate({ entryId: entry.id, liked: !entry.viewerHasLiked })}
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

const EXCERPT_LINES = 8

/** A highlighted preview of the shared code; `full` shows every line and, for projects, a file picker. */
function SolutionCode({ entryId, full, preview }: { entryId: string; full: boolean; preview?: CommunityEntrySummary['codePreview'] }) {
  // The river sends the first lines; the whole snapshot is fetched only when the reader opens the code.
  const usePreview = Boolean(preview) && !full
  const detail = useCommunityEntry(entryId, !usePreview)
  const [activePath, setActivePath] = useState<string | null>(null)
  if (usePreview && preview) {
    const excerpt = <CodeExcerpt code={preview.source} truncated={preview.lineCount > EXCERPT_LINES} />
    return preview.path ? <div className="river-files"><span className="river-files__path">{preview.path}</span>{excerpt}</div> : excerpt
  }
  const snapshot = detail.data?.snapshot
  if (detail.isLoading) return <div className="river-code river-code--loading" aria-hidden="true" />
  if (detail.isError) return <p className="river-muted" role="alert">This code could not be loaded.</p>
  if (snapshot && 'source' in snapshot) return <CodeExcerpt code={snapshot.source} maxLines={full ? undefined : EXCERPT_LINES} />
  if (snapshot && 'files' in snapshot) {
    const fallback = snapshot.files.find((file) => file.path === snapshot.entryFile) ?? snapshot.files[0]
    const selected = snapshot.files.find((file) => file.path === activePath) ?? fallback
    if (!selected) return null
    return (
      <div className="river-files">
        {full ? (
          <select aria-label="File" value={selected.path} onChange={(event) => setActivePath(event.target.value)}>
            {snapshot.files.map((file) => <option key={file.path} value={file.path}>{file.path}</option>)}
          </select>
        ) : <span className="river-files__path">{selected.path}</span>}
        <CodeExcerpt code={selected.content} maxLines={full ? undefined : EXCERPT_LINES} />
      </div>
    )
  }
  return null
}

function OwnerMenu({ entry }: { entry: CommunityEntrySummary }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    function onDown(event: MouseEvent) {
      if (!ref.current?.contains(event.target as Node)) setOpen(false)
    }
    function onKey(event: KeyboardEvent) { if (event.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])
  return (
    <div className="river-menu" ref={ref}>
      <button type="button" className="river-menu__button" aria-label="More actions" aria-expanded={open} onClick={() => setOpen((value) => !value)}>⋯</button>
      {open ? <div className="river-menu__popover"><CommunityEntryManagement entry={entry} /></div> : null}
    </div>
  )
}

function DeletePostButton({ entryId }: { entryId: string }) {
  const remove = useDeleteCommunityEntry()
  return (
    <div className="profile-solution-controls">
      <button
        type="button"
        className="river-text-button"
        disabled={remove.isPending}
        onClick={() => { if (window.confirm('Delete this post? Its likes and comments go with it.')) remove.mutate(entryId) }}
      >
        {remove.isPending ? 'Deleting…' : 'Delete post'}
      </button>
      {remove.isError ? <span role="alert">Could not delete. Please try again.</span> : null}
    </div>
  )
}

function LargeCard({ entry, pending, profileLayout }: { entry: CommunityEntrySummary; pending: boolean; profileLayout: boolean }) {
  const [expanded, setExpanded] = useState(false)
  const [showComments, setShowComments] = useState(false)
  const [showFullCode, setShowFullCode] = useState(false)
  const [shared, setShared] = useState(false)
  const body = entry.body ?? ''
  // Only prose is clamped; code blocks keep their own height limit.
  const prose = parsePostSegments(body).flatMap((segment) => segment.type === 'text' ? [segment.text] : []).join('\n')
  const isLong = prose.length > LONG_BODY_LIMIT || prose.split('\n').length > 6
  const isSolution = entry.kind !== 'POST'
  const isSystemPost = entry.kind === 'POST' && entry.author === null
  const title = entry.hasCustomTitle ? entry.title : null
  // A post's author may delete it, and so may the owner of the profile it was written on.
  const canManagePost = !isSolution && Boolean(entry.author?.isOwner || entry.target?.isOwner)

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
    <article className={`river-card${pending ? ' is-pending' : ''}`} id={`entry-${entry.id}`} aria-busy={pending || undefined}>
      <header className="river-card__header">
        {entry.author?.username
          ? <Link to={`/${entry.author.username}`} tabIndex={-1} aria-hidden="true"><AvatarPill avatarKey={entry.author.avatarKey} name={entry.author.username} size={32} /></Link>
          : <AvatarPill name={isSystemPost ? "Codeschooler" : "?"} size={32} />}
        {isSystemPost ? <span className="river-handle">Codeschooler · System</span> : <Handle username={entry.author?.username} />}
        <span className="river-dot" aria-hidden="true">·</span>
        {pending ? <span className="river-time">Posting…</span> : <Time iso={entry.createdAt} />}
        {entry.author?.isOwner && isSolution && !profileLayout ? <OwnerMenu entry={entry} /> : null}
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

      <MediaList media={entry.media} title={title ?? undefined} />

      {isSolution ? <SolutionCode entryId={entry.id} full={showFullCode} preview={entry.codePreview} /> : null}

      {entry.link ? (
        <Link className={`river-link river-link--${entry.link.kind}`} to={entry.link.href}>
          <KindTile kind={entry.link.kind} size={36} />
          <span className="river-link__text">
            <span className="river-link__title">{entry.link.title}</span>
            <span className="river-link__kind">{KIND_LABEL[entry.link.kind]}</span>
          </span>
          <span className="river-link__arrow" aria-hidden="true">→</span>
        </Link>
      ) : null}

      <footer className="river-card__footer">
        <LikeButton entry={entry} pending={pending} />
        <button
          type="button"
          className="river-action"
          disabled={pending}
          aria-expanded={showComments}
          aria-label={`${entry.commentCount} comments`}
          onClick={() => setShowComments((value) => !value)}
        >
          <span aria-hidden="true">💬</span> {compactCount(entry.commentCount)}
        </button>
        <button type="button" className="river-action" disabled={pending} onClick={() => void share()}>
          {shared ? 'Link copied' : 'Share'}
        </button>
        {isSolution ? (
          <button type="button" className="river-view-code" aria-expanded={showFullCode} onClick={() => setShowFullCode((value) => !value)}>
            {showFullCode ? 'Hide code' : profileLayout ? 'View' : 'View code →'}
          </button>
        ) : null}
      </footer>
      {profileLayout && isSolution && entry.author?.isOwner ? <div className="profile-solution-controls"><CommunityEntryManagement entry={entry} compact /></div> : null}
      {profileLayout && canManagePost && !pending ? <DeletePostButton entryId={entry.id} /> : null}
      {showComments ? (
        <CommunityComments entryId={entry.id} commentCount={entry.commentCount} canModerate={entry.author?.isOwner || entry.target?.isOwner} initiallyOpen hideToggle />
      ) : null}
    </article>
  )
}
