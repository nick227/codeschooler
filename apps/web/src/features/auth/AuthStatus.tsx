import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useCurrentUser, useLogout } from '@code-trainer/sdk'
import { AuthDialog } from './AuthDialog'
import { AvatarPill } from '../profile/AvatarPill'

export function AuthStatus() {
  const currentUser = useCurrentUser()
  const logout = useLogout()
  const [open, setOpen] = useState(false)
  const user = currentUser.data

  useEffect(() => {
    if (user) setOpen(false)
  }, [user])

  return (
    <>
      <div className="account-status">
        {user ? (
          <button type="button" className="header-account-action" disabled={logout.isPending} onClick={() => void logout.mutateAsync()}>
            Sign out
          </button>
        ) : (
          <button type="button" className="header-account-action" onClick={() => setOpen(true)}>
            Sign in
          </button>
        )}
        <Link to={user?.username ? `/${user.username}` : '/profile'} className="profile-header-link" aria-label={user ? `Profile: ${user.displayName}` : 'Profile'} title={user ? user.displayName : 'View your profile and awards'}>
          {user ? (
            <AvatarPill avatarKey={user.avatarKey} name={user.displayName} size={30} />
          ) : (
            <svg width="30" height="30" viewBox="0 0 32 32" fill="none" aria-hidden="true">
              <circle cx="16" cy="16" r="14.5" stroke="currentColor" />
              <circle cx="16" cy="12" r="4" fill="currentColor" />
              <path d="M8 23c.8-4.5 4-7 8-7s7.2 2.5 8 7" fill="currentColor" />
            </svg>
          )}
        </Link>
      </div>
      <AuthDialog key={open ? 'open' : 'closed'} open={open} onClose={() => setOpen(false)} initialMode="login" />
    </>
  )
}
