import { Navigate, useNavigate } from 'react-router-dom'
import { ApiError, useCurrentUser } from '@code-trainer/sdk'
import { AuthDialog } from '../auth/AuthDialog'

/** `/profile`: signed-in users go to their public URL; guests get the existing sign-in flow. */
export function ProfilePage() {
  const currentUser = useCurrentUser()
  const navigate = useNavigate()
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
  return <AuthDialog open onClose={() => navigate('/', { replace: true })} initialMode="login" />
}
