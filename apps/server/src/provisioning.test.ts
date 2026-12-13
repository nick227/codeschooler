import { randomBytes, randomUUID } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { FastifyInstance } from 'fastify'
import bcrypt from 'bcryptjs'
import { db } from '@code-trainer/db'
import { listPrivilegedAccounts, provisionAccount, seedPrivilegedAccounts, setUserRole, weakPasswordReason } from '@code-trainer/db/src/provisioning'
import { buildApp } from './app'

// Secure account provisioning (docs/31): no default privileged credentials,
// role changes only for existing accounts, every change audited.

const emails: string[] = []
const email = () => { const value = `provision-${randomUUID()}@test.local`; emails.push(value); return value }
const STRONG = 'Correct-horse-battery-7'

async function learner() {
  const address = email()
  const user = await db.user.create({ data: { email: address, passwordHash: await bcrypt.hash('learner-own-password', 4), displayName: 'Learner' } })
  const token = randomBytes(24).toString('hex')
  await db.session.create({ data: { token, userId: user.id, expiresAt: new Date(Date.now() + 3600_000) } })
  return { user, headers: { authorization: `Bearer ${token}` } }
}

let app: FastifyInstance
beforeAll(async () => { app = await buildApp({ docs: false }) })
afterAll(async () => {
  const users = await db.user.findMany({ where: { email: { in: emails } }, select: { id: true } })
  const ids = users.map((user: { id: string }) => user.id)
  await db.adminAuditEvent.deleteMany({ where: { resource: { in: ids.map((id: string) => `user:${id}`) } } })
  await db.session.deleteMany({ where: { userId: { in: ids } } })
  await db.user.deleteMany({ where: { id: { in: ids } } })
  await app.close()
})

describe('privileged account provisioning', () => {
  it('rejects weak passwords for privileged accounts', () => {
    expect(weakPasswordReason('password123', 'a@b.dev')).toMatch(/at least 12/)
    expect(weakPasswordReason('Password-123!', 'a@b.dev')).toMatch(/common/)
    expect(weakPasswordReason('maria.lopez-2026', 'maria.lopez@b.dev')).toMatch(/email/)
    expect(weakPasswordReason('aaaaaaaaaaaaab', 'a@b.dev')).toMatch(/distinct/)
    expect(weakPasswordReason(STRONG, 'a@b.dev')).toBeNull()
  })

  it('creates no privileged account from the seed unless credentials are configured', async () => {
    // Only this test's own addresses are checked: other suites create privileged accounts in parallel.
    expect(await seedPrivilegedAccounts({})).toEqual([])
    const refused = [email(), email()]
    await expect(seedPrivilegedAccounts({ SEED_ADMIN_EMAIL: refused[0] })).rejects.toThrow(/SEED_ADMIN_PASSWORD/)
    await expect(seedPrivilegedAccounts({ SEED_ADMIN_EMAIL: refused[1], SEED_ADMIN_PASSWORD: 'password123' })).rejects.toThrow(/at least 12/)
    expect(await db.user.count({ where: { email: { in: refused } } })).toBe(0)

    const configured = email()
    const lines = await seedPrivilegedAccounts({ SEED_EDITOR_EMAIL: configured, SEED_EDITOR_PASSWORD: STRONG })
    expect(lines.join('\n')).not.toContain(STRONG)
    const created = await db.user.findUniqueOrThrow({ where: { email: configured } })
    expect(created.role).toBe('CONTENT_EDITOR')
    expect(await bcrypt.compare(STRONG, created.passwordHash)).toBe(true)
    expect(await db.adminAuditEvent.findFirst({ where: { resource: `user:${created.id}`, action: 'provision-account', source: 'cli' } })).not.toBeNull()
  })

  it('keeps an existing account password when provisioning sets its role', async () => {
    const { user } = await learner()
    expect(await provisionAccount({ email: user.email, password: STRONG, displayName: 'x', role: 'ADMIN' })).toBe('role-set')
    const after = await db.user.findUniqueOrThrow({ where: { id: user.id } })
    expect(after.role).toBe('ADMIN')
    expect(after.passwordHash).toBe(user.passwordHash)
  })

  it('changes roles only for existing accounts, audits it, and the server follows on the next request', async () => {
    await expect(setUserRole(`nobody-${randomUUID()}@test.local`, 'ADMIN')).rejects.toThrow(/register first/)
    await expect(setUserRole('x@test.local', 'OWNER' as never)).rejects.toThrow(/Unknown role/)

    const { user, headers } = await learner()
    expect((await app.inject({ method: 'GET', url: '/admin/tags', headers })).statusCode).toBe(403)
    const change = await setUserRole(user.email, 'CONTENT_EDITOR')
    expect(change).toMatchObject({ previousRole: 'LEARNER', role: 'CONTENT_EDITOR', revokedSessions: 0 })
    expect((await app.inject({ method: 'GET', url: '/admin/tags', headers })).statusCode).toBe(200)
    expect((await app.inject({ method: 'GET', url: '/auth/me', headers })).json().data.capabilities).toEqual(['content-studio'])
    expect((await listPrivilegedAccounts()).find((account) => account.id === user.id)).toMatchObject({ role: 'CONTENT_EDITOR', activeSessions: 1, legacySeedAccount: false })

    // Remediation: demote and sign out everywhere.
    const demoted = await setUserRole(user.email, 'LEARNER', { revokeSessions: true })
    expect(demoted.revokedSessions).toBe(1)
    expect((await app.inject({ method: 'GET', url: '/admin/tags', headers })).statusCode).toBe(401)
    const events = await db.adminAuditEvent.findMany({ where: { resource: `user:${user.id}` }, orderBy: { createdAt: 'asc' } })
    expect(events.map((event: { action: string }) => event.action)).toEqual(['set-role', 'set-role+revoke-sessions'])
    expect(events.every((event: { source: string; result: string }) => event.source === 'cli' && event.result === 'succeeded')).toBe(true)
  })
})
