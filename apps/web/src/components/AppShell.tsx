import { createContext, useContext, type ReactNode } from 'react'
import { NavLink } from 'react-router-dom'
import { useCapability } from '@code-trainer/sdk'
import { MobileNavigation } from './MobileNavigation'
import { Brand } from './Brand'
import { AuthStatus } from '../features/auth/AuthStatus'

const AppShellContext = createContext(false)

function AppShellFrame({ children }: { children: ReactNode }) {
  // Shown only to users who may use it; the server authorizes every request regardless.
  const studio = useCapability('content-studio')
  return (
    <AppShellContext.Provider value={true}>
      <div className="app-shell">
        <header className="site-header">
          <Brand />
          <nav aria-label="Primary navigation">
            <NavLink to="/learn">Challenges</NavLink>
            <NavLink to="/projects">Projects</NavLink>
            <NavLink to="/community">Community</NavLink>
            <NavLink to="/interview">Interview</NavLink>
            <NavLink to="/knowledge">Knowledge</NavLink>
            {studio.allowed ? <NavLink to="/admin/content">Studio</NavLink> : null}
          </nav>
          <div className="desktop-account"><AuthStatus /></div>
          <MobileNavigation studio={studio.allowed} />
        </header>
        <main>{children}</main>
      </div>
    </AppShellContext.Provider>
  )
}

export function AppShell({ children }: { children: ReactNode }) {
  const insideShell = useContext(AppShellContext)
  if (insideShell) return <>{children}</>
  return <AppShellFrame>{children}</AppShellFrame>
}
