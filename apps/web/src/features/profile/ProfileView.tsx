import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ApiError, useCreateCommunityPost, useCurrentUser, useUpdateProfile, useUserProfile, type components } from '@code-trainer/sdk'
import { FollowControls, FollowCounts } from './FollowControls'
import { ProfileName, ProfileBio, ProfileAvatar, ProfileLinks } from './ProfileIdentity'
import { CreatorContent } from './CreatorContent'
import { PostComposerModal } from '../community/PostComposerModal'
import { detectMedia, stripMediaUrls } from '../community/riverFormat'

type Profile = components['schemas']['PublicProfile']

export function ProfileView() {
  const { username = '' } = useParams()
  const profile = useUserProfile(username)
  if (profile.isLoading) return <div className="creator-page"><p role="status">Loading profile…</p></div>
  if (profile.isError || !profile.data) {
    const status = profile.error instanceof ApiError ? profile.error.status : undefined
    const [heading, detail] = status === 403
      ? [`@${username.toLowerCase()} keeps their profile private`, 'Their posts and comments still appear in Community.']
      : status === 404
        ? ['Profile not found', 'No member has this username.']
        : ['Could not load profile', 'Please try again in a moment.']
    return <div className="creator-page"><header className="creator-hero"><h1>{heading}</h1><p>{detail}</p><Link to="/community">Back to Community</Link></header></div>
  }
  return <ProfileHome key={profile.data.username} profile={profile.data} />
}

function ProfileHome({ profile: p }: { profile: Profile }) {
  const [draft, setDraft] = useState('')
  const [postError, setPostError] = useState<string | null>(null)
  const [privacyDraft, setPrivacyDraft] = useState<boolean | null>(null)
  const create = useCreateCommunityPost()
  const me = useCurrentUser()
  const update = useUpdateProfile()
  const awards = p.awards.filter((award) => award.unlocked)
  const { challenges, projects, knowledge } = p.learningProgress
  const xp = p.stats.totalXp % 100

  async function publish() {
    if (create.isPending) return
    setPostError(null)
    const media = detectMedia(draft)
    try {
      await create.mutateAsync({
        body: stripMediaUrls(draft, media),
        media: media.map(({ type, url }) => ({ type, url })),
        // On someone else's profile this is a wall post: it appears here, not in the Community feed.
        ...(p.isOwner ? {} : { targetUsername: p.username }),
      })
      setDraft('')
    } catch (error) { setPostError(error instanceof Error ? error.message : 'Could not publish. Please try again.') }
  }
  return <div className="creator-page">
    <header className="creator-hero">
      <div className="creator-identity">
        <ProfileAvatar profile={p} />
        <div className="creator-identity-main">
          <div className="creator-name"><ProfileName profile={p} /></div>
          <FollowCounts followerCount={p.followerCount} followingCount={p.followingCount} />
        </div>
        {!p.isOwner ? <div className="creator-identity-actions"><FollowControls username={p.username} followerCount={p.followerCount} followingCount={p.followingCount} isFollowing={p.isFollowing} isOwner={false} showCounts={false} /></div> : null}
      </div>
      <div className="profile-header-details"><ProfileBio profile={p} /><ProfileLinks profile={p} /></div>
      {p.isOwner ? <div className="profile-privacy">
        <label><input type="checkbox" checked={privacyDraft ?? !p.isPublic} disabled={update.isPending} onChange={(event) => { const value = event.target.checked; setPrivacyDraft(value); void update.mutateAsync({ isPublic: !value }).finally(() => setPrivacyDraft(null)).catch(() => {}) }} />Private profile</label>
        {update.isError ? <p role="alert">Could not save privacy settings. Please try again.</p> : null}
      </div> : null}
    </header>

    {awards.length ? <section className="profile-awards" aria-label="Awards">
      <div className="profile-awards-grid">{awards.map((award) => <article key={award.id}>
        <span className="profile-award-icon" aria-hidden="true">{award.icon}</span><div><h3>{award.title}</h3><p>{award.description}</p><span className="profile-award-status">Unlocked · +{award.xpBonus} XP</span></div>
      </article>)}</div>
    </section> : null}

    <section className="profile-stats" aria-label="Stats">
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

    <CreatorContent username={p.username} section="media" />
    <div className="profile-river">
      {/* Anyone signed in can post here; a private profile only hides this page from others. */}
      {me.data && (p.isOwner || p.isPublic) ? <PostComposerModal inline author={{ username: me.data.username, avatarKey: me.data.avatarKey }} placeholder={p.isOwner ? undefined : `Write on @${p.username}'s profile`} value={draft} error={postError} onChange={setDraft} onSubmit={() => void publish()} onClose={() => {}} posting={create.isPending} /> : null}
      <CreatorContent username={p.username} section="posts" />
    </div>
  </div>
}
