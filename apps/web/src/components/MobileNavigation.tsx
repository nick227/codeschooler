import { useEffect, useRef, useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { useCurrentUser, useLogout } from '@code-trainer/sdk'
import { AuthDialog } from '../features/auth/AuthDialog'
import { AvatarPill } from '../features/profile/AvatarPill'

const NAV_ITEMS = [
  { to: '/learn', label: 'Challenges', icon: 'M2 4h6a4 4 0 0 1 4 4v12a3 3 0 0 0-3-3H2z M22 4h-6a4 4 0 0 0-4 4v12a3 3 0 0 1 3-3h7z' },
  { to: '/projects', label: 'Projects', icon: 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z' },
  { to: '/community', label: 'Community', icon: 'M4 5h16v11H8l-4 4z M8 9h8 M8 12h5' },
  { to: '/interview', label: 'Interview', icon: 'M21 12a8 8 0 0 1-8 8H7l-4 2 1.3-3.9A8 8 0 1 1 21 12z' },
  { to: '/knowledge', label: 'Knowledge', icon: 'M9 18h6 M10 21h4 M12 3a6 6 0 0 0-3.8 10.6c.5.5.8 1.2.8 1.9V16h6v-.5c0-.7.3-1.4.8-1.9A6 6 0 0 0 12 3z' },
]

const STUDIO_ITEM = {
  to: '/admin/content',
  label: 'Studio',
  icon: 'M12 20h9 M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4z',
}

const SIGN_OUT_ICON = 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4 M16 17l5-5-5-5 M21 12H9'
const SAVE_PROGRESS_ICON = 'M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4 M10 17l5-5-5-5 M15 12H3'

function NavIcon({ d }: { d: string }) {
  return (
    <svg
      className="mobile-nav-icon"
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={d} />
    </svg>
  )
}

export function MobileNavigation({ studio }: { studio: boolean }) {
  const user = useCurrentUser().data
  const logout = useLogout()
  const location = useLocation()
  const container = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const [authOpen, setAuthOpen] = useState(false)

  useEffect(() => {
    setOpen(false)
  }, [location.pathname, location.search, location.hash])

  useEffect(() => {
    const media = window.matchMedia('(max-width: 860px)')
    const resize = () => { if (!media.matches) setOpen(false) }
    media.addEventListener('change', resize)
    return () => media.removeEventListener('change', resize)
  }, [])

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: PointerEvent) => {
      if (container.current && !container.current.contains(event.target as Node)) {
        setOpen(false)
      }
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        setOpen(false)
        trigger.current?.focus()
      }
    }
    const onFocusIn = (event: FocusEvent) => {
      if (container.current && !container.current.contains(event.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown, true)
    document.addEventListener('focusin', onFocusIn)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown, true)
      document.removeEventListener('focusin', onFocusIn)
    }
  }, [open])

  const close = () => setOpen(false)
  const showAuth = () => {
    setOpen(false)
    setAuthOpen(true)
  }

  const items = studio ? [...NAV_ITEMS, STUDIO_ITEM] : NAV_ITEMS

  return (
    <>
      <div ref={container} className="mobile-header-controls">
        <button
          ref={trigger}
          type="button"
          className={`mobile-menu-button${open ? ' is-open' : ''}`}
          aria-label={open ? 'Close navigation' : 'Open navigation'}
          aria-expanded={open}
          aria-controls="mobile-navigation"
          onClick={() => setOpen((wasOpen) => !wasOpen)}
        >
          <span className="mobile-menu-icon" aria-hidden="true">
            <span />
            <span />
          </span>
        </button>
        {open && (
          <div id="mobile-navigation" className="mobile-nav-dropdown">
            <nav aria-label="Mobile navigation" className="mobile-nav-list">
              {items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) => isActive ? 'mobile-nav-link active' : 'mobile-nav-link'}
                  onClick={close}
                >
                  <NavIcon d={item.icon} />
                  <span>{item.label}</span>
                </NavLink>
              ))}
            </nav>
            <div className="mobile-nav-account">
              <NavLink
                to="/profile"
                className={({ isActive }) => isActive ? 'mobile-nav-profile active' : 'mobile-nav-profile'}
                onClick={close}
              >
                <AvatarPill avatarKey={user?.avatarKey} name={user ? user.displayName : '?'} />
                <span className="mobile-nav-identity">
                  <span className="mobile-nav-name">{user ? user.displayName : 'Profile'}</span>
                  {user?.email ? <span className="mobile-nav-email">{user.email}</span> : null}
                </span>
              </NavLink>
              {user ? (
                <button
                  type="button"
                  className="mobile-nav-action"
                  disabled={logout.isPending}
                  onClick={() => { close(); logout.mutate() }}
                >
                  <NavIcon d={SIGN_OUT_ICON} />
                  <span>Sign out</span>
                </button>
              ) : (
                <button
                  type="button"
                  className="mobile-nav-action is-primary"
                  onClick={showAuth}
                >
                  <NavIcon d={SAVE_PROGRESS_ICON} />
                  <span>Save progress</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>
      <AuthDialog open={authOpen} onClose={() => { setAuthOpen(false); trigger.current?.focus() }} />
    </>
  )
}
