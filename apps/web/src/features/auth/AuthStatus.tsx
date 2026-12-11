import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useCurrentUser, useLogout } from '@code-trainer/sdk'
import { AuthDialog } from './AuthDialog'

export function AuthStatus() {
  const currentUser = useCurrentUser()
  const logout = useLogout()
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (currentUser.data) setOpen(false)
  }, [currentUser.data])

  if (currentUser.data) return (
    <div className="account-status">
      <Link to="/profile" className="profile-header-link" title="View your profile and awards">
        <span className="profile-avatar-pill">{currentUser.data.displayName.charAt(0).toUpperCase()}</span>
        <span className="profile-username">{currentUser.data.displayName}</span>
      </Link>
      <button className="quiet-button" onClick={() => void logout.mutateAsync()}>Sign out</button>
    </div>
  )

  return (
    <>
      <div className="account-status">
        <Link to="/profile" className="profile-header-link" title="View your profile and awards">
          <span className="profile-avatar-pill">?</span>
          <span className="profile-username">Profile</span>
        </Link>
        <button className="quiet-button" onClick={() => setOpen(true)}>Save progress</button>
      </div>
      <AuthDialog open={open} onClose={() => setOpen(false)} />
    </>
  )
}
