import type { UserRole } from './security'

/**
 * What each administrative area allows, by role. The server enforces roles
 * per operation from the OpenAPI spec; this map is what /auth/me reports so
 * the app can show only the navigation a user may use. A test keeps the two
 * in agreement.
 */
export const CAPABILITIES = {
  'content-studio': ['ADMIN', 'CONTENT_EDITOR'],
  'ai-usage': ['ADMIN'],
  'audit-log': ['ADMIN'],
} as const satisfies Record<string, readonly UserRole[]>

export type Capability = keyof typeof CAPABILITIES

export function capabilitiesFor(role: string): Capability[] {
  return (Object.keys(CAPABILITIES) as Capability[]).filter((capability) => (CAPABILITIES[capability] as readonly string[]).includes(role))
}

/** The capability an administrative path belongs to. */
export function capabilityForPath(path: string): Capability | null {
  if (path.startsWith('/admin/ai')) return 'ai-usage'
  if (path.startsWith('/admin/audit')) return 'audit-log'
  if (path.startsWith('/admin')) return 'content-studio'
  return null
}
