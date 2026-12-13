import { randomUUID } from 'node:crypto'
import bcrypt from 'bcryptjs'
import { db } from './client'

// Privileged account provisioning (docs/31). There are no default privileged
// credentials: an ADMIN or CONTENT_EDITOR exists only because someone
// promoted a registered account (`pnpm admin:role set`) or configured seed
// credentials explicitly. Every role change is recorded in AdminAuditEvent.

export const ROLES = ['LEARNER', 'CONTENT_EDITOR', 'ADMIN'] as const
export type Role = (typeof ROLES)[number]

/** Accounts created by earlier versions of the seed, with the password `password123`. */
export const LEGACY_SEED_EMAILS = ['admin@codetrainer.dev', 'editor@codetrainer.dev'] as const

const MIN_PASSWORD_LENGTH = 12
const COMMON = ['password', 'password123', 'admin', 'administrator', 'changeme', 'letmein', 'qwerty', 'codetrainer', 'secret', 'welcome']

export function isRole(value: string): value is Role {
  return (ROLES as readonly string[]).includes(value)
}

/** Why a password is unacceptable for a privileged account, or null when it is acceptable. */
export function weakPasswordReason(password: string, email: string): string | null {
  if (password.length < MIN_PASSWORD_LENGTH) return `must be at least ${MIN_PASSWORD_LENGTH} characters`
  const lower = password.toLowerCase()
  if (COMMON.some((word) => lower.replace(/[^a-z]/g, '') === word || lower === word)) return 'is a common password'
  const local = email.split('@')[0]!.toLowerCase()
  if (local.length >= 4 && lower.includes(local)) return 'must not contain the email name'
  if (new Set(password).size < 5) return 'has too few distinct characters'
  return null
}

async function audit(action: string, userId: string, result: 'succeeded' | 'failed') {
  await db.adminAuditEvent.create({
    data: { requestId: randomUUID(), source: 'cli', action, method: 'CLI', resource: `user:${userId}`, statusCode: result === 'succeeded' ? 200 : 500, result },
  })
}

export interface RoleChange {
  userId: string
  email: string
  previousRole: Role
  role: Role
  revokedSessions: number
}

/**
 * Sets the role of an existing account; it takes effect on the account's next
 * request. Never creates accounts or touches passwords. With revokeSessions,
 * also signs the account out everywhere.
 */
export async function setUserRole(email: string, role: Role, options: { revokeSessions?: boolean } = {}): Promise<RoleChange> {
  if (!isRole(role)) throw new Error(`Unknown role "${role}". Use one of: ${ROLES.join(', ')}.`)
  const user = await db.user.findUnique({ where: { email } })
  if (!user) throw new Error(`No account with email ${email}. The person must register first.`)
  await db.user.update({ where: { id: user.id }, data: { role } })
  const revoked = options.revokeSessions ? (await db.session.deleteMany({ where: { userId: user.id } })).count : 0
  await audit(options.revokeSessions ? 'set-role+revoke-sessions' : 'set-role', user.id, 'succeeded')
  return { userId: user.id, email, previousRole: user.role as Role, role, revokedSessions: revoked }
}

export interface PrivilegedAccount {
  id: string
  email: string
  role: Role
  createdAt: Date
  activeSessions: number
  legacySeedAccount: boolean
}

/** Every account holding a privileged role, flagging accounts created by the old seed. */
export async function listPrivilegedAccounts(now: Date = new Date()): Promise<PrivilegedAccount[]> {
  const users = await db.user.findMany({ where: { role: { in: ['ADMIN', 'CONTENT_EDITOR'] } }, orderBy: { createdAt: 'asc' }, select: { id: true, email: true, role: true, createdAt: true } })
  return Promise.all(users.map(async (user) => ({
    ...user,
    role: user.role as Role,
    activeSessions: await db.session.count({ where: { userId: user.id, expiresAt: { gt: now } } }),
    legacySeedAccount: (LEGACY_SEED_EMAILS as readonly string[]).includes(user.email),
  })))
}

/**
 * The seed's privileged accounts: created only when SEED_ADMIN_EMAIL /
 * SEED_ADMIN_PASSWORD (and SEED_EDITOR_*) are set, with acceptable passwords.
 * With nothing configured, nothing privileged is created.
 */
export async function seedPrivilegedAccounts(env: Record<string, string | undefined>): Promise<string[]> {
  const lines: string[] = []
  for (const [role, prefix, displayName] of [['ADMIN', 'SEED_ADMIN', 'Administrator'], ['CONTENT_EDITOR', 'SEED_EDITOR', 'Content Editor']] as const) {
    const email = env[`${prefix}_EMAIL`]
    const password = env[`${prefix}_PASSWORD`]
    if (!email && !password) continue
    if (!email || !password) throw new Error(`Set both ${prefix}_EMAIL and ${prefix}_PASSWORD, or neither.`)
    const outcome = await provisionAccount({ email, password, displayName, role })
    lines.push(`✓ ${role}: ${email} (${outcome}; password from ${prefix}_PASSWORD)`)
  }
  return lines
}

/**
 * Creates a privileged account from explicitly supplied credentials (seed).
 * An existing account keeps its password; only its role is set.
 */
export async function provisionAccount(input: { email: string; password: string; displayName: string; role: Exclude<Role, 'LEARNER'> }): Promise<'created' | 'role-set' | 'unchanged'> {
  const reason = weakPasswordReason(input.password, input.email)
  if (reason) throw new Error(`Password for ${input.email} ${reason}.`)
  const existing = await db.user.findUnique({ where: { email: input.email } })
  if (existing) {
    if (existing.role === input.role) return 'unchanged'
    await setUserRole(input.email, input.role)
    return 'role-set'
  }
  const created = await db.user.create({
    data: { email: input.email, displayName: input.displayName, passwordHash: await bcrypt.hash(input.password, 12), role: input.role, isVerified: true },
  })
  await audit('provision-account', created.id, 'succeeded')
  return 'created'
}
