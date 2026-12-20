import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ApiError, useUpdateProfile, useUserProfile } from '@code-trainer/sdk'
import { Avatar, AvatarPicker, InlineText } from './ProfileEditors'
import { FollowControls } from './FollowControls'
import { MySharedSolutions } from '../community/MySharedSolutions'

const XP_PER_LEVEL = 100

/** The one profile surface: owners get edit affordances, visitors get the read-only view. */
export function ProfileView() {
  const { username = '' } = useParams()
  const navigate = useNavigate()
  const profile = useUserProfile(username)
  const update = useUpdateProfile()
  const [pickingAvatar, setPickingAvatar] = useState(false)

  if (profile.isLoading) return <div className="profile-page"><p>Loading profile…</p></div>

  if (profile.isError || !profile.data) {
    const notFound = profile.error instanceof ApiError && profile.error.status === 404
    return (
      <div className="profile-page">
        <header className="profile-hero ui-stack">
          <h1>{notFound ? 'Profile not found' : 'Could not load profile'}</h1>
          <p className="profile-subtitle">{notFound ? 'This profile does not exist or is private.' : 'Please try again in a moment.'}</p>
          <Link to="/" className="primary-button">Back to home</Link>
        </header>
      </div>
    )
  }

  const p = profile.data
  const owner = p.isOwner
  const { totalXp, level, completedChallengeCount, mastery } = p.stats
  const currentLevelXp = totalXp % XP_PER_LEVEL
  const a = p.activity
  const unlocked = p.awards.filter((a) => a.unlocked).length

  // The username is the only name: it is the display name and the profile URL.
  const saveUsername = async (next: string) => {
    const saved = await update.mutateAsync({ username: next })
    navigate(`/${saved.username}`, { replace: true })
  }

  return (
    <div className="profile-page">
      <header className="profile-hero">
        <div className="profile-avatar-container">
          <Avatar avatarKey={p.avatarKey} name={p.username} large />
          <span className="profile-level-badge">Lvl {level}</span>
          {owner ? (
            <button type="button" className="avatar-edit-trigger" aria-label="Change avatar" aria-expanded={pickingAvatar} onClick={() => setPickingAvatar((v) => !v)}>✎</button>
          ) : null}
          {pickingAvatar && owner ? (
            <AvatarPicker
              value={p.avatarKey}
              pending={update.isPending}
              onClose={() => setPickingAvatar(false)}
              onPick={(avatarKey) => void update.mutateAsync({ avatarKey }).then(() => setPickingAvatar(false))}
            />
          ) : null}
        </div>
        <div className="profile-hero-meta">
          <div className="profile-name-row ui-stack">
            {owner ? (
              <InlineText value={p.username} label="username" kind="username" maxLength={20} onSave={saveUsername}>
                <h1>{p.username}</h1>
              </InlineText>
            ) : (
              <h1>{p.username}</h1>
            )}
            <FollowControls
              username={p.username}
              followerCount={p.followerCount}
              followingCount={p.followingCount}
              isFollowing={p.isFollowing}
              isOwner={owner}
            />
            {owner ? (
              <label className="privacy-toggle">
                <input
                  type="checkbox"
                  checked={!p.isPublic}
                  disabled={update.isPending}
                  onChange={(e) => void update.mutateAsync({ isPublic: !e.target.checked })}
                />
                <span>Make private</span>
              </label>
            ) : null}
            {owner ? (
              <label className="privacy-toggle">
                <input
                  type="checkbox"
                  checked={p.autoShareSolutions ?? true}
                  disabled={update.isPending}
                  onChange={(e) => void update.mutateAsync({ autoShareSolutions: e.target.checked })}
                />
                <span>Automatically share verified Challenge and Project solutions when my profile is public</span>
              </label>
            ) : null}
          </div>
        </div>
        {owner ? (
          <div className="profile-hero-actions">
            <Link to="/learn" className="primary-button">Continue Learning <span aria-hidden="true">→</span></Link>
          </div>
        ) : null}
      </header>

      <section className="profile-section ui-stack" aria-label="Progress summary">
        <h2 className="section-title">Learning Stats</h2>
        <div className="profile-stats-grid">
          <div className="profile-stat-card ui-stack">
            <span className="stat-label">Level</span>
            <span className="stat-value">{level}</span>
            <span className="stat-detail">{XP_PER_LEVEL - currentLevelXp} XP to Level {level + 1}</span>
          </div>
          <div className="profile-stat-card ui-stack">
            <span className="stat-label">Total XP</span>
            <span className="stat-value">{totalXp}</span>
            <span className="stat-detail">Earned from completions</span>
          </div>
          <div className="profile-stat-card ui-stack">
            <span className="stat-label">Challenges Completed</span>
            <span className="stat-value">{completedChallengeCount}</span>
            <span className="stat-detail">Server verified</span>
          </div>
          <div className="profile-stat-card ui-stack">
            <span className="stat-label">Awards Unlocked</span>
            <span className="stat-value">{unlocked} / {p.awards.length}</span>
            <span className="stat-detail">Milestones achieved</span>
          </div>
        </div>
        <div className="xp-progress-wrapper ui-stack">
          <div className="xp-progress-header">
            <span>Level {level} Progress</span>
            <span>{currentLevelXp} / {XP_PER_LEVEL} XP</span>
          </div>
          <div className="xp-progress-bar-track">
            <div className="xp-progress-bar-fill" style={{ width: `${currentLevelXp}%` }} />
          </div>
        </div>
      </section>

      <section className="profile-section ui-stack" aria-label="Activity">
        <h2 className="section-title">Activity</h2>
        <div className="profile-stats-grid">
          <div className="profile-stat-card ui-stack">
            <span className="stat-label">Current Streak</span>
            <span className="stat-value">{a.currentStreak} {a.currentStreak === 1 ? 'day' : 'days'}</span>
            <span className="stat-detail">Longest: {a.longestStreak} {a.longestStreak === 1 ? 'day' : 'days'}</span>
          </div>
          <div className="profile-stat-card ui-stack">
            <span className="stat-label">XP This Week</span>
            <span className="stat-value">{a.xpLast7Days}</span>
            <span className="stat-detail">{a.activeDays} active {a.activeDays === 1 ? 'day' : 'days'} overall</span>
          </div>
          <div className="profile-stat-card ui-stack">
            <span className="stat-label">Knowledge Quizzes</span>
            <span className="stat-value">{a.questionsAnswered ? `${Math.round((a.questionsCorrect / a.questionsAnswered) * 100)}%` : '—'}</span>
            <span className="stat-detail">{a.questionsAnswered} answered · {a.lessonsRead} lessons read</span>
          </div>
          <div className="profile-stat-card ui-stack">
            <span className="stat-label">Interviews</span>
            <span className="stat-value">{a.interviewsCompleted}</span>
            <span className="stat-detail">{a.lastActiveAt ? `Last active ${new Date(a.lastActiveAt).toLocaleDateString()}` : 'No activity yet'}</span>
          </div>
        </div>
      </section>

      <section className="profile-section ui-stack" aria-label="Awards and achievements">
        <div className="section-header">
          <div>
            <h2 className="section-title">Awards &amp; Milestones</h2>
            <p className="section-desc">Badges earned by completing challenges and building real JavaScript programs.</p>
          </div>
          <span className="award-count-chip">{unlocked} of {p.awards.length} unlocked</span>
        </div>
        <div className="awards-grid">
          {p.awards.map((award) => (
            <div key={award.id} className={`award-card ${award.unlocked ? 'is-unlocked' : 'is-locked'}`}>
              <div className="award-icon">{award.icon}</div>
              <div className="award-info ui-stack">
                <div className="award-title-row ui-cluster">
                  <h3>{award.title}</h3>
                  <span className="award-xp">+{award.xpBonus} XP</span>
                </div>
                <p>{award.description}</p>
                <span className="award-status-label">{award.unlocked ? '✓ Unlocked' : `🔒 ${award.requirement}`}</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {mastery.length > 0 ? (
        <section className="profile-section ui-stack" aria-label="Skills breakdown">
          <h2 className="section-title">Skills</h2>
          <div className="skills-pill-grid">
            {mastery.map((m) => (
              <span key={m.skillId} className="skill-tag active">{m.skillId} · {Math.round(m.masteryScore * 100)}%</span>
            ))}
          </div>
        </section>
      ) : null}
      {owner ? <MySharedSolutions /> : null}
    </div>
  )
}
