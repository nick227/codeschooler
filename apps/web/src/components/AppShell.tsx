import type { ReactNode } from 'react'
import { NavLink } from 'react-router-dom'
import { useCapability } from '@code-trainer/sdk'
import { Brand } from './Brand'
import { AuthStatus } from '../features/auth/AuthStatus'

export function AppShell({ children }: { children: ReactNode }) {
  // Shown only to users who may use it; the server authorizes every request regardless.
  const studio = useCapability('content-studio')
  return (
    <div className="app-shell">
      <header className="site-header">
        <Brand />
        <nav aria-label="Primary navigation">
          <NavLink to="/learn">Learn</NavLink>
          <NavLink to="/projects">Projects</NavLink>
          <NavLink to="/interview">Interview</NavLink>
          <NavLink to="/knowledge">Knowledge</NavLink>
          {studio.allowed ? <NavLink to="/admin/content">Studio</NavLink> : null}
        </nav>
        <AuthStatus />
      </header>
      <main>{children}</main>
    </div>
  )
}
