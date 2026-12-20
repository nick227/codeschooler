import { randomBytes, randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { FastifyInstance } from 'fastify'
import { db } from '@code-trainer/db'
import { buildApp, loadOpenApiSpec } from './app'
import { USER_ROLES } from './plugins/security'
import { CAPABILITIES, capabilitiesFor, capabilityForPath } from './plugins/capabilities'

// Administrative authorization (security release). Every operation's access
// rule comes from the OpenAPI spec and is enforced by one security handler.
// The matrix below is derived from the spec, so new operations are covered
// automatically. Denied requests are checked to never reach a handler.

type Operation = { method: string; path: string; operationId: string; roles: string[] | null }

const spec = loadOpenApiSpec() as {
  security: Array<Record<string, string[]>>
  paths: Record<string, Record<string, { operationId?: string; security?: Array<Record<string, string[]>> }>>
}

/** roles: null = public; [] = any signed-in user; otherwise one of the listed roles. */
const operations: Operation[] = Object.entries(spec.paths).flatMap(([path, methods]) =>
  Object.entries(methods).filter(([, op]) => op?.operationId).map(([method, op]) => {
    const security = op.security ?? spec.security
    return { method: method.toUpperCase(), path, operationId: op.operationId!, roles: security.length === 0 ? null : security[0]!.bearerAuth ?? [] }
  }))

const adminOperations = operations.filter((op) => op.path.startsWith('/admin'))

// Adding to this list makes an operation reachable without signing in.
const PUBLIC_OPERATIONS = [
  'getMode', 'getQuizSet', 'getKnowledgeLesson', 'getKnowledgeAsset', 'submitKnowledgeAnswer', 'register', 'login', 'listTracks', 'getTrack', 'getSection', 'getChallenge',
  'getLegacyLocation', 'getProject', 'requestHint', 'getInterviewCatalog', 'createInterviewPlan', 'evaluateInterviewResponse',
  'getInterviewHint', 'reviewLocalInterview', 'getUserProfile', 'checkUsernameAvailable',
  // Guests can browse Community: the feed, its rails, a published entry and its comments. Posting, liking and commenting need an account.
  'listCommunityEntries', 'getCommunityEntry', 'listCommunityComments', 'getCommunityRails',
]

const url = (path: string) => path.replace(/\{[^}]+\}/g, 'authz-does-not-exist')
const hasBody = (method: string) => ['POST', 'PUT', 'PATCH'].includes(method)

const users: string[] = []
async function account(role: (typeof USER_ROLES)[number], options: { expired?: boolean; suspended?: boolean } = {}) {
  const user = await db.user.create({ data: { email: `authz-${randomUUID()}@test.local`, passwordHash: 'x', displayName: 'Authz test', role, ...(options.suspended ? { suspendedAt: new Date() } : {}) } })
  users.push(user.id)
  const token = randomBytes(24).toString('hex')
  await db.session.create({ data: { token, userId: user.id, expiresAt: new Date(Date.now() + (options.expired ? -60_000 : 3600_000)) } })
  return { authorization: `Bearer ${token}` }
}

/**
 * Content Studio rows created or changed since `since`. Other suites running
 * in parallel create their own fixtures (prefixed below), which are ignored.
 */
const FIXTURE_PREFIXES = ['audit-', 'test-admin-']
async function studioChangesSince(since: Date) {
  const own = (slug: string | null) => !FIXTURE_PREFIXES.some((prefix) => (slug ?? '').startsWith(prefix))
  const [items, categories, tags, skills, generations] = await Promise.all([
    db.contentItem.findMany({ where: { OR: [{ createdAt: { gte: since } }, { updatedAt: { gte: since } }] }, select: { slug: true } }),
    db.category.findMany({ where: { OR: [{ createdAt: { gte: since } }, { updatedAt: { gte: since } }] }, select: { slug: true } }),
    db.tag.findMany({ where: { OR: [{ createdAt: { gte: since } }, { updatedAt: { gte: since } }] }, select: { slug: true } }),
    db.skill.findMany({ where: { OR: [{ createdAt: { gte: since } }, { updatedAt: { gte: since } }] }, select: { slug: true } }),
    db.contentGeneration.count({ where: { createdAt: { gte: since } } }),
  ])
  return {
    items: items.filter((row: { slug: string | null }) => own(row.slug)).length,
    categories: categories.filter((row: { slug: string | null }) => own(row.slug)).length,
    tags: tags.filter((row: { slug: string | null }) => own(row.slug)).length,
    skills: skills.filter((row: { slug: string | null }) => own(row.slug)).length,
    generations,
  }
}
const NONE = { items: 0, categories: 0, tags: 0, skills: 0, generations: 0 }

let app: FastifyInstance
let learner: Record<string, string>
let editor: Record<string, string>
let admin: Record<string, string>

beforeAll(async () => {
  app = await buildApp({ docs: false })
  learner = await account('LEARNER')
  editor = await account('CONTENT_EDITOR')
  admin = await account('ADMIN')
})

afterAll(async () => {
  // Audit rows are written after the response; give the last ones a moment before cleaning up.
  await new Promise((resolve) => setTimeout(resolve, 300))
  await db.adminAuditEvent.deleteMany({ where: { OR: [{ requestId: { in: requestIds } }, { actorId: { in: users } }] } })
  await db.session.deleteMany({ where: { userId: { in: users } } })
  await db.user.deleteMany({ where: { id: { in: users } } })
  await app.close()
})

// Refused and write requests are audited; remember their ids to remove this test's rows afterwards.
const requestIds: string[] = []
const call = async (op: Operation, headers: Record<string, string> = {}) => {
  const response = await app.inject({ method: op.method as 'GET', url: url(op.path), headers, ...(hasBody(op.method) ? { payload: {} } : {}) })
  requestIds.push(String(response.headers['x-request-id']))
  return response
}

describe('authorization rules in the OpenAPI spec', () => {
  it('requires a privileged role for every administrative operation', () => {
    expect(adminOperations.length).toBe(17)
    for (const op of adminOperations) {
      expect(op.roles, `${op.operationId} must declare roles`).not.toBeNull()
      expect(op.roles!.length, `${op.operationId} must declare roles`).toBeGreaterThan(0)
      expect(op.roles, `${op.operationId} must not admit learners`).not.toContain('LEARNER')
    }
    // AI administration and the audit trail are for administrators only; Content Studio also admits content editors.
    for (const op of adminOperations) {
      const expected = op.path.startsWith('/admin/ai') || op.path.startsWith('/admin/audit') ? ['ADMIN'] : ['ADMIN', 'CONTENT_EDITOR']
      expect(op.roles, op.operationId).toEqual(expected)
    }
  })

  it('reports capabilities that match what the server enforces', () => {
    for (const op of adminOperations) {
      const capability = capabilityForPath(op.path)!
      expect([...CAPABILITIES[capability]].sort(), op.operationId).toEqual([...op.roles!].sort())
    }
    expect(capabilitiesFor('LEARNER')).toEqual([])
    expect(capabilitiesFor('CONTENT_EDITOR')).toEqual(['content-studio'])
    expect(capabilitiesFor('ADMIN')).toEqual(['content-studio', 'ai-usage', 'audit-log'])
  })

  it('names only roles that exist, and only on administrative operations', () => {
    const prismaRoles = readFileSync(resolve(__dirname, '../../../packages/db/prisma/schema.prisma'), 'utf8').match(/enum UserRole \{([^}]*)\}/)![1]!.trim().split(/\s+/)
    expect([...USER_ROLES].sort()).toEqual([...prismaRoles].sort())
    for (const op of operations) for (const role of op.roles ?? []) expect(USER_ROLES).toContain(role)
    expect(operations.filter((op) => op.roles && op.roles.length > 0 && !op.path.startsWith('/admin'))).toEqual([])
  })

  it('keeps the set of public operations deliberate', () => {
    expect(operations.filter((op) => op.roles === null).map((op) => op.operationId).sort()).toEqual([...PUBLIC_OPERATIONS].sort())
  })
})

describe('administrative operations over direct API requests', () => {
  it('refuse anonymous, expired, suspended and learner requests before any handler runs', async () => {
    const expired = await account('ADMIN', { expired: true })
    const suspended = await account('ADMIN', { suspended: true })
    const since = new Date(Date.now() - 1000)
    for (const op of adminOperations) {
      expect((await call(op)).statusCode, `${op.operationId} anonymous`).toBe(401)
      expect((await call(op, expired)).statusCode, `${op.operationId} expired session`).toBe(401)
      expect((await call(op, suspended)).statusCode, `${op.operationId} suspended admin`).toBe(403)
      const response = await call(op, learner)
      expect(response.statusCode, `${op.operationId} learner`).toBe(403)
      expect(response.json()).toEqual({ error: 'You do not have permission to do this' })
      // A forged cookie or an unknown token is no better.
      expect((await call(op, { cookie: 'token=forged' })).statusCode, `${op.operationId} forged cookie`).toBe(401)
    }
    expect(await studioChangesSince(since)).toEqual(NONE)
  })

  it('refuse content editors on AI administration', async () => {
    for (const op of adminOperations.filter((entry) => entry.roles!.length === 1)) {
      expect((await call(op, editor)).statusCode, op.operationId).toBe(403)
    }
  })

  it('still serve administrators and content editors their permitted operations', async () => {
    const reads = adminOperations.filter((op) => op.method === 'GET' && !op.path.includes('{'))
    for (const op of reads) {
      expect((await call(op, admin)).statusCode, `${op.operationId} admin`).toBe(200)
      if (op.roles!.includes('CONTENT_EDITOR')) expect((await call(op, editor)).statusCode, `${op.operationId} editor`).toBe(200)
    }
    // Writes reach the handler (which reports the missing item), without changing anything.
    const since = new Date(Date.now() - 1000)
    for (const operationId of ['adminGetContent', 'adminUpdateContent', 'adminDeleteContent']) {
      const op = adminOperations.find((entry) => entry.operationId === operationId)!
      for (const headers of [admin, editor]) expect((await call(op, headers)).statusCode, operationId).toBe(404)
    }
    expect(await studioChangesSince(since)).toEqual(NONE)
  })
})

describe('Community writes over direct API requests', () => {
  // Posting, including on another member's profile, and deleting a post need a live, unsuspended account.
  const writes = ['createCommunityPost', 'deleteCommunityEntry'].map((operationId) => operations.find((op) => op.operationId === operationId)!)

  it('require a signed-in member', () => {
    for (const op of writes) expect(op.roles, op.operationId).toEqual([])
  })

  it('refuse anonymous, expired, forged and suspended callers before any handler runs', async () => {
    const expired = await account('LEARNER', { expired: true })
    const suspended = await account('LEARNER', { suspended: true })
    for (const op of writes) {
      expect((await call(op)).statusCode, `${op.operationId} anonymous`).toBe(401)
      expect((await call(op, expired)).statusCode, `${op.operationId} expired session`).toBe(401)
      expect((await call(op, { cookie: 'token=forged' })).statusCode, `${op.operationId} forged cookie`).toBe(401)
      expect((await call(op, suspended)).statusCode, `${op.operationId} suspended`).toBe(403)
    }
  })
})

describe('roles through ordinary account APIs', () => {
  it('cannot be chosen at registration', async () => {
    const email = `authz-${randomUUID()}@test.local`
    const response = await app.inject({ method: 'POST', url: '/auth/register', payload: { email, password: 'long-enough-password', displayName: 'Climber', username: `climber-${randomBytes(3).toString('hex')}`, role: 'ADMIN' } })
    const created = await db.user.findUnique({ where: { email } })
    if (created) users.push(created.id)
    // Unknown fields are rejected or stripped at the boundary; either way no privilege is granted.
    expect([201, 400]).toContain(response.statusCode)
    if (created) expect(created.role).toBe('LEARNER')
    expect(response.body).not.toContain('"role"')
  })

  it('are never exposed or accepted by the account endpoints; /auth/me reports only capabilities', async () => {
    const me = await app.inject({ method: 'GET', url: '/auth/me', headers: admin })
    expect(me.statusCode).toBe(200)
    expect(me.body).not.toContain('ADMIN')
    expect(me.json().data.capabilities).toEqual(['content-studio', 'ai-usage', 'audit-log'])
    expect((await app.inject({ method: 'GET', url: '/auth/me', headers: editor })).json().data.capabilities).toEqual(['content-studio'])
    expect((await app.inject({ method: 'GET', url: '/auth/me', headers: learner })).json().data.capabilities).toEqual([])
    // No operation in the spec accepts a role or updates a user.
    expect(operations.some((op) => /user|role|account/i.test(op.operationId) && op.method !== 'GET')).toBe(false)
  })
})
