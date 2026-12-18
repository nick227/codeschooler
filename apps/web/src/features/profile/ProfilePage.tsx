import { useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { ApiError, useCurrentUser } from '@code-trainer/sdk'
import { AuthDialog } from '../auth/AuthDialog'

/** `/profile`: signed-in users go to their public URL; guests are invited to sign up for one. */
export function ProfilePage() {
  const currentUser = useCurrentUser()
  const [open, setOpen] = useState(false)
  if (currentUser.isLoading) return <div className="profile-page"><p>Loading…</p></div>
  if (currentUser.data?.username) return <Navigate to={`/${currentUser.data.username}`} replace />
  const isGuest = currentUser.error instanceof ApiError && currentUser.error.status === 401
  if (currentUser.isError && !isGuest) {
    return (
      <div className="profile-page">
        <header className="profile-hero ui-stack">
          <h1>Could not verify your account</h1>
          <p className="profile-subtitle">We couldn’t confirm your sign-in, so we won’t ask you to create another account. Please try again.</p>
          <button type="button" className="primary-button" disabled={currentUser.isFetching} onClick={() => void currentUser.refetch()}>Try again</button>
        </header>
      </div>
    )
  }
  if (currentUser.data) {
    return (
      <div className="profile-page">
        <header className="profile-hero ui-stack">
          <h1>Profile setup in progress</h1>
          <p className="profile-subtitle">You’re signed in, but your profile isn’t ready yet. Your account is safe; please try again.</p>
          <button type="button" className="primary-button" disabled={currentUser.isFetching} onClick={() => void currentUser.refetch()}>Try again</button>
        </header>
      </div>
    )
  }
  return (
    <div className="profile-page">
      <header className="profile-hero ui-stack">
        <h1>Create your profile</h1>
        <p className="profile-subtitle">Sign up to get a profile page at your own link, with your level, XP, awards and skills. Progress you make as a guest is merged into your account.</p>
        <div className="ui-cluster">
          <button type="button" className="primary-button" onClick={() => setOpen(true)}>Sign up</button>
          <Link to="/learn" className="link-button">Keep learning</Link>
        </div>
      </header>
      <AuthDialog key={open ? 'open' : 'closed'} open={open} onClose={() => setOpen(false)} initialMode="register" />
    </div>
  )
}
