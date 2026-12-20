import { useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ApiError, useCreateCommunityPost, useUpdateProfile, useUserProfile, type components } from '@code-trainer/sdk'
import { Avatar } from './ProfileEditors'
import { FollowControls, FollowCounts } from './FollowControls'
import { CreatorProfileEditor } from './CreatorProfileEditor'
import { PROFILE_SOCIALS, socialHandle, type SocialKey } from './profileSocials'
import { CreatorContent, FeaturedSolution } from './CreatorContent'
import { PostComposerModal } from '../community/PostComposerModal'
import { detectMedia, stripMediaUrls } from '../community/riverFormat'

type Profile = components['schemas']['PublicProfile']

export function ProfileView() {
  const { username = '' } = useParams()
  const profile = useUserProfile(username)
  if (profile.isLoading) return <div className="creator-page"><p role="status">Loading profile…</p></div>
  if (profile.isError || !profile.data) {
    const missing = profile.error instanceof ApiError && profile.error.status === 404
    return <div className="creator-page"><header className="creator-hero"><h1>{missing ? 'Profile not found' : 'Could not load profile'}</h1><p>{missing ? 'This profile does not exist or is private.' : 'Please try again in a moment.'}</p><Link to="/">Home</Link></header></div>
  }
  return <ProfileHome key={profile.data.username} profile={profile.data} />
}

function ProfileHome({ profile: p }: { profile: Profile }) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')
  const [postError, setPostError] = useState<string | null>(null)
  const [privacyDraft, setPrivacyDraft] = useState<boolean | null>(null)
  const editButton = useRef<HTMLButtonElement>(null)
  const closeEditor = () => { setEditing(false); requestAnimationFrame(() => editButton.current?.focus()) }
  const create = useCreateCommunityPost()
  const update = useUpdateProfile()
  const awards = p.awards.filter((award) => award.unlocked)
  const links = Object.entries(PROFILE_SOCIALS).flatMap(([key, { label, base }]) => {
    const handle = socialHandle(key as SocialKey, p.links)
    return handle ? [{ key, label, url: base + encodeURIComponent(handle) }] : []
  })
  const { challenges, projects, knowledge } = p.learningProgress
  const xp = p.stats.totalXp % 100

  async function publish() {
    if (create.isPending) return
    setPostError(null)
    const media = detectMedia(draft)
    try {
      await create.mutateAsync({ body: stripMediaUrls(draft, media), media: media.map(({ type, url }) => ({ type, url })) })
      setDraft('')
    } catch (error) { setPostError(error instanceof Error ? error.message : 'Could not publish. Please try again.') }
  }
  return <div className="creator-page">
    <header className="creator-hero">
      <div className="creator-identity">
        <div className="creator-avatar"><Avatar avatarKey={p.avatarKey} name={p.username} large /></div>
        <div className="creator-identity-main">
          <div className="creator-name"><h1>{p.username}</h1></div>
          <FollowCounts followerCount={p.followerCount} followingCount={p.followingCount} />
        </div>
        <div className="creator-identity-actions">
          {p.isOwner ? <button ref={editButton} className="secondary-button" onClick={() => setEditing(true)} aria-expanded={editing} disabled={editing}>Edit</button>
            : <FollowControls username={p.username} followerCount={p.followerCount} followingCount={p.followingCount} isFollowing={p.isFollowing} isOwner={false} showCounts={false} />}
        </div>
      </div>
      {editing ? <CreatorProfileEditor profile={p} onClose={closeEditor} /> : <div className="profile-header-details">
        {p.bio ? <p className="profile-header-bio">{p.bio}</p> : p.isOwner ? <button type="button" className="river-text-button" onClick={() => setEditing(true)}>Add About</button> : null}
        {links.length ? <ul className="creator-links">{links.map(({ key, label, url }) => <li key={key}><a href={url} target="_blank" rel="noopener noreferrer">{label} ↗</a></li>)}</ul> : null}
      </div>}
      {p.isOwner ? <div className="profile-privacy">
        <label><input type="checkbox" checked={privacyDraft ?? !p.isPublic} disabled={update.isPending} onChange={(event) => { const value = event.target.checked; setPrivacyDraft(value); void update.mutateAsync({ isPublic: !value }).finally(() => setPrivacyDraft(null)).catch(() => {}) }} />Private profile</label>
        {update.isError ? <p role="alert">Could not save privacy settings. Please try again.</p> : null}
      </div> : null}
    </header>

    <section className="profile-stats" aria-label="Stats">
      <h2>Stats</h2>
      <div className="profile-stats-strip">
        <div><Link to="/learn">Challenges</Link><strong>{challenges.completed}<small> / {challenges.total}</small></strong><span>Completed</span></div>
        <div><Link to="/projects">Projects</Link><strong>{projects.completed}<small> / {projects.total}</small></strong><span>Completed</span></div>
        <div><Link to="/knowledge">Knowledge</Link><strong>{knowledge.read}<small> / {knowledge.total}</small></strong><span>Lessons marked read</span></div>
        <div><span>Level / XP</span><strong>{p.stats.level}<small> · {p.stats.totalXp.toLocaleString()} XP</small></strong><progress max={100} value={xp} aria-label={`Level ${p.stats.level} progress`} /><span>{100 - xp} XP to Level {p.stats.level + 1}</span></div>
      </div>
      <div className="profile-activity" aria-label="Activity">
        <h3>Activity</h3>
        <span><strong>{p.activity.activeDays}</strong> Active days <small>all time</small></span>
        <span><strong>{p.activity.questionsAnswered ? `${Math.round(p.activity.questionsCorrect / p.activity.questionsAnswered * 100)}%` : '—'}</strong> Quiz accuracy <small>{p.activity.questionsCorrect} / {p.activity.questionsAnswered} answers · all time</small></span>
        <span><strong>{p.publishedSolutionCount}</strong> Published solutions <small>current</small></span>
      </div>
    </section>

    {p.isOwner && p.isPublic ? <PostComposerModal inline author={{ username: p.username, avatarKey: p.avatarKey }} value={draft} error={postError} onChange={setDraft} onSubmit={() => void publish()} onClose={() => {}} posting={create.isPending} /> : null}

    <CreatorContent username={p.username} section="media" featuredEntryId={p.featuredEntryId} owner={p.isOwner} />
    <CreatorContent username={p.username} section="posts" featuredEntryId={p.featuredEntryId} owner={p.isOwner} />
    {p.featuredEntryId ? <FeaturedSolution entryId={p.featuredEntryId} owner={p.isOwner} /> : null}


    {awards.length ? <section className="profile-awards" aria-label="Awards & Milestones">
      <div className="creator-section-heading"><h2>Awards &amp; Milestones</h2><span>{awards.length} / {p.awards.length}</span></div>
      <div className="profile-awards-grid">{awards.map((award) => <article key={award.id}>
        <span className="profile-award-icon" aria-hidden="true">{award.icon}</span><div><h3>{award.title}</h3><p>{award.description}</p><span className="profile-award-status">Unlocked · +{award.xpBonus} XP</span></div>
      </article>)}</div>
    </section> : null}

  </div>
}
