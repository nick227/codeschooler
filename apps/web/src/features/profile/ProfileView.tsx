import { useState, type CSSProperties } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ApiError, useCreateCommunityPost, useUserProfile, type components } from '@code-trainer/sdk'
import { Avatar } from './ProfileEditors'
import { avatarFor } from './avatars'
import { avatarColorsFor } from './AvatarPill'
import { FollowControls } from './FollowControls'
import { CreatorProfileEditor, PROFILE_LINK_LABELS } from './CreatorProfileEditor'
import { CreatorContent, FeaturedWork } from './CreatorContent'
import { PostComposerModal } from '../community/PostComposerModal'
import { detectMedia, stripMediaUrls } from '../community/riverFormat'
import { MySharedSolutions } from '../community/MySharedSolutions'

type Profile = components['schemas']['PublicProfile']

export function ProfileView() {
  const { username = '' } = useParams()
  const profile = useUserProfile(username)
  if (profile.isLoading) return <div className="profile-page"><p role="status">Loading profile…</p></div>
  if (profile.isError || !profile.data) {
    const missing = profile.error instanceof ApiError && profile.error.status === 404
    return <div className="profile-page"><header className="profile-hero ui-stack"><h1>{missing ? 'Profile not found' : 'Could not load profile'}</h1><p>{missing ? 'This profile does not exist or is private.' : 'Please try again in a moment.'}</p><Link to="/" className="primary-button">Back to home</Link></header></div>
  }
  return <CreatorProfile key={profile.data.username} profile={profile.data} />
}

function CreatorProfile({ profile: p }: { profile: Profile }) {
  const [editing, setEditing] = useState(false)
  const [composing, setComposing] = useState(false)
  const [draft, setDraft] = useState('')
  const [postError, setPostError] = useState<string | null>(null)
  const [shareMessage, setShareMessage] = useState('')
  const create = useCreateCommunityPost()
  const palette = avatarFor(p.avatarKey) ?? avatarColorsFor(p.username)
  const cover = { '--creator-from': palette?.from ?? '#3157b7', '--creator-to': palette?.to ?? '#116b57' } as CSSProperties
  const progress = p.stats.totalXp % 100
  const awards = p.awards.filter((award) => award.unlocked)
  const links = Object.entries(p.links)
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
      else { await navigator.clipboard.writeText(url); setShareMessage('Profile link copied') }
    } catch (error) { if (!(error instanceof DOMException && error.name === 'AbortError')) setShareMessage('Could not share. Copy the address from your browser.') }
  }
  const credibility = <><strong>Level {p.stats.level}</strong><span>{p.stats.completedChallengeCount} solved</span><span>{p.shippedCount} shipped</span><span>{p.activity.currentStreak}d streak</span></>
  return <div className="creator-page" style={cover}>
    <header className="creator-hero">
      <div className="creator-cover" aria-hidden="true" />
      <div className="creator-identity">
        <div className="creator-avatar"><Avatar avatarKey={p.avatarKey} name={p.username} large /><span>Lv {p.stats.level}</span></div>
        <div className="creator-identity-actions">
          {p.isOwner ? <><button className="primary-button" onClick={() => setEditing(true)}>Edit profile</button><button className="secondary-button" onClick={() => setComposing(true)} disabled={!p.isPublic} title={!p.isPublic ? 'Make your profile public to post' : undefined}>Create post</button></> : null}
          {p.isPublic ? <button type="button" className="creator-share" onClick={() => void share()}>Share profile ↗</button> : <span className="creator-private">Private profile</span>}
        </div>
        <div className="creator-name"><h1>{p.displayName}</h1><span>@{p.username}</span></div>
        {p.headline ? <p className="creator-headline">{p.headline}</p> : p.isOwner ? <button className="creator-prompt" onClick={() => setEditing(true)}>Add a headline</button> : null}
        {p.skills.length ? <ul className="creator-skills" aria-label="Self-described skills">{p.skills.map((skill) => <li key={skill}>{skill}</li>)}</ul> : null}
        <FollowControls username={p.username} followerCount={p.followerCount} followingCount={p.followingCount} isFollowing={p.isFollowing} isOwner={p.isOwner} />
        {p.links.support ? <a className="creator-support" href={p.links.support} target="_blank" rel="noopener noreferrer">Support my work ↗</a> : null}
        {shareMessage ? <p role="status" className="creator-share-status">{shareMessage}</p> : null}
      </div>
    </header>

    <div className="creator-layout">
      <div className="creator-showcase">
        {p.featuredEntryId ? <FeaturedWork entryId={p.featuredEntryId} owner={p.isOwner} /> : p.isOwner ? <p className="creator-curate-hint">Make this space yours. Choose “Feature on profile” on your best post or solution.</p> : null}
        <CreatorContent username={p.username} section="media" featuredEntryId={p.featuredEntryId} owner={p.isOwner} />
        <CreatorContent username={p.username} section="created" featuredEntryId={p.featuredEntryId} owner={p.isOwner} />
        <div className="creator-mobile-proof" aria-label="Progress summary">{credibility}</div>
        <CreatorContent username={p.username} section="posts" featuredEntryId={p.featuredEntryId} owner={p.isOwner} />
        {p.isOwner ? <div className="creator-post-invite"><p>Share what you’re working on.</p><button className="river-text-button" disabled={!p.isPublic} onClick={() => setComposing(true)}>Create a post →</button>{!p.isPublic ? <p>Make your profile public in Edit profile to publish.</p> : null}</div> : null}
        {p.isOwner ? <details className="creator-manage"><summary>Manage shared solutions</summary><MySharedSolutions /></details> : null}
      </div>
      <aside className="creator-rail" aria-label="About and learning progress">
        <section className="creator-progress">
          <h2>Learning, in practice</h2>
          <div className="creator-proof">{credibility}</div>
          <div className="creator-xp"><span>{p.stats.totalXp.toLocaleString()} XP</span><span>{100 - progress} to level {p.stats.level + 1}</span></div>
          <progress max={100} value={progress} aria-label={`Level ${p.stats.level} progress`} />
        </section>
        {awards.length ? <section><h2>Milestones</h2><ul className="creator-awards">{awards.map((award) => <li key={award.id} title={award.description}><span aria-hidden="true">✓</span> {award.title}</li>)}</ul></section> : null}
        {p.curriculumProgress.length ? <section className="creator-tracks"><h2>Curriculum progress</h2>{p.curriculumProgress.map((track) => <div key={track.id}><Link to={`/learn/${track.id}/${track.sectionId}`}>{track.title}</Link><span>{track.completed} of {track.total} exercises completed</span><progress value={track.completed} max={track.total} aria-label={`${track.title}: ${track.completed} of ${track.total} exercises completed`} /></div>)}</section> : null}
        <section className="creator-about"><h2>About</h2>{p.bio ? <p>{p.bio}</p> : p.isOwner ? <button className="creator-prompt" onClick={() => setEditing(true)}>Tell people about yourself</button> : null}
          {links.length ? <ul>{links.map(([key, url]) => <li key={key}><a href={url} target="_blank" rel="noopener noreferrer">{PROFILE_LINK_LABELS[key as keyof typeof PROFILE_LINK_LABELS]} <span aria-hidden="true">↗</span></a></li>)}</ul> : null}
          <p className="creator-joined">Joined {new Date(p.createdAt).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</p>
        </section>
      </aside>
    </div>
    {editing ? <CreatorProfileEditor profile={p} onClose={() => setEditing(false)} /> : null}
    {composing ? <PostComposerModal author={{ username: p.username, avatarKey: p.avatarKey }} value={draft} error={postError} onChange={setDraft} onSubmit={() => void publish()} onClose={() => setComposing(false)} pending={create.isPending} /> : null}
  </div>
}
