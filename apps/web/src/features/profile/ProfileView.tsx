import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ApiError, useCreateCommunityPost, useUpdateProfile, useUserProfile, type components } from '@code-trainer/sdk'
import { Avatar } from './ProfileEditors'
import { FollowControls, FollowCounts } from './FollowControls'
import { CreatorProfileEditor, PROFILE_LINK_LABELS } from './CreatorProfileEditor'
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
  const [composing, setComposing] = useState(false)
  const [draft, setDraft] = useState('')
  const [postError, setPostError] = useState<string | null>(null)
  const [shareMessage, setShareMessage] = useState('')
  const [privacyDraft, setPrivacyDraft] = useState<boolean | null>(null)
  const create = useCreateCommunityPost()
  const update = useUpdateProfile()
  const awards = p.awards.filter((award) => award.unlocked)
  const links = Object.entries(p.links).filter(([key]) => key !== 'support')
  const { challenges, projects, knowledge } = p.learningProgress
  const xp = p.stats.totalXp % 100

  async function publish() {
    if (create.isPending) return
    setPostError(null)
    const media = detectMedia(draft)
    try {
      await create.mutateAsync({ body: stripMediaUrls(draft, media), media: media.map(({ type, url }) => ({ type, url })) })
      setDraft(''); setComposing(false)
    } catch (error) { setPostError(error instanceof Error ? error.message : 'Could not publish. Please try again.') }
  }
  async function share() {
    const url = `${window.location.origin}/${p.username}`
    try {
      if (navigator.share) await navigator.share({ title: p.displayName, url })
      else { await navigator.clipboard.writeText(url); setShareMessage('Link copied') }
    } catch (error) { if (!(error instanceof DOMException && error.name === 'AbortError')) setShareMessage('Could not share. Copy the address from your browser.') }
  }

  return <div className="creator-page">
    <header className="creator-hero">
      <div className="creator-identity">
        <div className="creator-avatar"><Avatar avatarKey={p.avatarKey} name={p.username} large /></div>
        <div className="creator-identity-main">
          <div className="creator-name"><h1>{p.displayName}</h1><span>@{p.username}</span></div>
          {p.headline || p.bio ? <p className="creator-headline">{p.headline || p.bio}</p> : null}
          <FollowCounts followerCount={p.followerCount} followingCount={p.followingCount} />
        </div>
        <div className="creator-identity-actions">
          {p.isOwner ? <>
            <Link className="primary-button" to="/learn">Continue Learning →</Link>
            <button className="secondary-button" onClick={() => setEditing(true)}>Edit profile</button>
            <button className="secondary-button" onClick={() => setComposing(true)} disabled={!p.isPublic} title={!p.isPublic ? 'Make your profile public to post' : undefined}>Post</button>
          </> : <FollowControls username={p.username} followerCount={p.followerCount} followingCount={p.followingCount} isFollowing={p.isFollowing} isOwner={false} showCounts={false} />}
          <button type="button" className="secondary-button" onClick={() => void share()} disabled={!p.isPublic}>Share ↗</button>
          {p.links.support ? <a className="creator-support" href={p.links.support} target="_blank" rel="noopener noreferrer">Support ↗</a> : null}
        </div>
      </div>
      {shareMessage ? <p role="status" className="creator-share-status">{shareMessage}</p> : null}
      {p.isOwner ? <div className="profile-privacy">
        <label><input type="checkbox" checked={privacyDraft ?? !p.isPublic} disabled={update.isPending} onChange={(event) => { const value = event.target.checked; setPrivacyDraft(value); void update.mutateAsync({ isPublic: !value }).finally(() => setPrivacyDraft(null)).catch(() => {}) }} />Private profile</label>
        {update.isError ? <p role="alert">Could not save privacy settings. Please try again.</p> : null}
      </div> : null}
    </header>

    <section className="profile-stats" aria-label="Learning Stats">
      <h2>Learning Stats</h2>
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

    <CreatorContent username={p.username} section="media" featuredEntryId={p.featuredEntryId} owner={p.isOwner} />
    <CreatorContent username={p.username} section="posts" featuredEntryId={p.featuredEntryId} owner={p.isOwner} />
    {p.featuredEntryId ? <FeaturedSolution entryId={p.featuredEntryId} owner={p.isOwner} /> : null}


    {awards.length ? <section className="profile-awards" aria-label="Awards & Milestones">
      <div className="creator-section-heading"><h2>Awards &amp; Milestones</h2><span>{awards.length} / {p.awards.length}</span></div>
      <div className="profile-awards-grid">{awards.map((award) => <article key={award.id}>
        <span className="profile-award-icon" aria-hidden="true">{award.icon}</span><div><h3>{award.title}</h3><p>{award.description}</p><span className="profile-award-status">Unlocked · +{award.xpBonus} XP</span></div>
      </article>)}</div>
    </section> : null}

    {p.skills.length || p.learningSkills.length || p.isOwner ? <section className="profile-skills" aria-label="Skills">
      <h2>Skills</h2>
      {p.skills.length ? <><h3>Curated skills</h3><ul className="creator-skills">{p.skills.map((skill) => <li key={skill}>{skill}</li>)}</ul></> : p.isOwner ? <button className="river-text-button" onClick={() => setEditing(true)}>Add skills</button> : null}
      {p.learningSkills.length ? <><h3>Learning-derived skills</h3><p className="profile-skills-note">Percentages show completed exercises for each skill, not proficiency.</p><ul className="creator-skills">{p.learningSkills.map((skill) => <li key={skill.id}><strong>{skill.label}</strong> · {Math.round(skill.completed / skill.total * 100)}% <span>({skill.completed} / {skill.total} exercises)</span></li>)}</ul></> : null}
    </section> : null}

    <footer className="creator-about">
      {p.bio && p.bio !== p.headline ? <p>{p.bio}</p> : null}
      {links.length ? <><h2>Links</h2><ul className="creator-links">{links.map(([key, url]) => <li key={key}><a href={url} target="_blank" rel="noopener noreferrer">{PROFILE_LINK_LABELS[key as keyof typeof PROFILE_LINK_LABELS]} ↗</a></li>)}</ul></> : null}
      <p className="creator-joined">Joined {new Date(p.createdAt).toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' })}</p>
    </footer>
    {editing ? <CreatorProfileEditor profile={p} onClose={() => setEditing(false)} /> : null}
    {composing ? <PostComposerModal author={{ username: p.username, avatarKey: p.avatarKey }} value={draft} error={postError} onChange={setDraft} onSubmit={() => void publish()} onClose={() => setComposing(false)} posting={create.isPending} /> : null}
  </div>
}
