import type { ReactNode } from 'react'
import { NavLink } from 'react-router-dom'
import { useCapability, useCurrentUser, type Capability } from '@code-trainer/sdk'
import { AppShell } from '../../components/AppShell'

// Role-aware administrative navigation. Shows only the areas the signed-in
// user's capabilities allow; the server still authorizes every request.

const AREAS: Array<{ capability: Capability; to: string; label: string }> = [
  { capability: 'content-studio', to: '/admin/content', label: 'Content Studio' },
  { capability: 'ai-usage', to: '/admin/ai', label: 'AI Usage' },
  { capability: 'audit-log', to: '/admin/audit', label: 'Audit log' },
]

export function AdminNav() {
  const capabilities = useCurrentUser().data?.capabilities ?? []
  const areas = AREAS.filter((area) => capabilities.includes(area.capability))
  if (areas.length < 2) return null
  return (
    <nav className="admin-nav" aria-label="Administration">
      {areas.map((area) => (
        <NavLink key={area.to} to={area.to} className={({ isActive }) => `secondary-button${isActive ? ' is-active' : ''}`} end={area.to !== '/admin/content'}>
          {area.label}
        </NavLink>
      ))}
    </nav>
  )
}

/** Renders an administrative page only for users with the capability; others get a plain notice and no requests are made. */
export function RequireCapability({ capability, children }: { capability: Capability; children: ReactNode }) {
  const { allowed, loading } = useCapability(capability)
  if (allowed) return <>{children}</>
  // The shell stays mounted while the account loads. Unmounting it would
  // remount its /auth/me observer, and React Query refetches a failed query
  // on mount, which loops for signed-out visitors.
  return (
    <AppShell>
      {loading ? null : (
        <div className="page-frame admin-studio">
          <header className="studio-heading"><p className="eyebrow">Administration</p><h1>No access</h1></header>
          <p className="admin-ai__notice" role="alert">Your account doesn't have access to this page.</p>
        </div>
      )}
    </AppShell>
  )
}
