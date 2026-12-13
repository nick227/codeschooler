import { randomBytes, randomUUID } from 'node:crypto'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { FastifyInstance, InjectOptions } from 'fastify'
import { db } from '@code-trainer/db'
import { buildApp } from './app'
import { auditResult } from './plugins/audit'

// Administrative audit trail (docs/31): actor, time, action, resource,
// result and request id; no request content; append-only; admins only.

const users: string[] = []
const requestIds: string[] = []
async function account(role: 'LEARNER' | 'CONTENT_EDITOR' | 'ADMIN') {
  const user = await db.user.create({ data: { email: `audit-${randomUUID()}@test.local`, passwordHash: 'x', displayName: 'Audit test', role } })
  users.push(user.id)
  const token = randomBytes(24).toString('hex')
  await db.session.create({ data: { token, userId: user.id, expiresAt: new Date(Date.now() + 3600_000) } })
  return { userId: user.id, headers: { authorization: `Bearer ${token}` } }
}

/** The audit row is written after the response is sent. */
async function eventFor(requestId: string) {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const row = await db.adminAuditEvent.findFirst({ where: { requestId } })
    if (row) return row
    await new Promise((resolve) => setTimeout(resolve, 25))
  }
  return null
}

let app: FastifyInstance
let admin: Awaited<ReturnType<typeof account>>
let learner: Awaited<ReturnType<typeof account>>
const categories: string[] = []

async function send(options: InjectOptions) {
  const response = await app.inject(options)
  requestIds.push(String(response.headers['x-request-id']))
  return response
}

beforeAll(async () => {
  app = await buildApp({ docs: false })
  admin = await account('ADMIN')
  learner = await account('LEARNER')
})

afterAll(async () => {
  await new Promise((resolve) => setTimeout(resolve, 200))
  await db.adminAuditEvent.deleteMany({ where: { OR: [{ requestId: { in: requestIds } }, { actorId: { in: users } }] } })
  await db.category.deleteMany({ where: { slug: { in: categories } } })
  await db.session.deleteMany({ where: { userId: { in: users } } })
  await db.user.deleteMany({ where: { id: { in: users } } })
  await app.close()
})

describe('administrative audit trail', () => {
  it('records a successful change with actor, action, resource, result and request id, and none of its content', async () => {
    const slug = `audit-secret-${randomUUID()}`
    categories.push(slug)
    const response = await send({ method: 'POST', url: '/admin/categories?note=private-query', headers: admin.headers, payload: { slug, name: 'Private category name' } })
    expect(response.statusCode).toBe(201)
    const requestId = String(response.headers['x-request-id'])
    expect(requestId).toMatch(/^[0-9a-f-]{36}$/)
    const event = await eventFor(requestId)
    expect(event).toMatchObject({ actorId: admin.userId, actorRole: 'ADMIN', source: 'api', action: 'adminCreateCategory', method: 'POST', resource: '/admin/categories', statusCode: 201, result: 'succeeded' })
    const stored = JSON.stringify(event)
    for (const secret of [slug, 'Private category name', 'private-query', 'Bearer']) expect(stored).not.toContain(secret)
  })

  it('records refused attempts, naming the account when a session identified it', async () => {
    const denied = await send({ method: 'DELETE', url: '/admin/content/some-item', headers: learner.headers })
    expect(denied.statusCode).toBe(403)
    expect(await eventFor(String(denied.headers['x-request-id']))).toMatchObject({ actorId: learner.userId, actorRole: 'LEARNER', action: 'adminDeleteContent', resource: '/admin/content/some-item', statusCode: 403, result: 'denied' })

    const anonymousRead = await send({ method: 'GET', url: '/admin/ai/ledger' })
    expect(anonymousRead.statusCode).toBe(401)
    expect(await eventFor(String(anonymousRead.headers['x-request-id']))).toMatchObject({ actorId: null, actorRole: null, action: 'listAdminAiLedger', result: 'denied', statusCode: 401 })
  })

  it('records failed changes, and does not record successful reads', async () => {
    const failed = await send({ method: 'PATCH', url: '/admin/content/does-not-exist', headers: admin.headers, payload: { title: 'x' } })
    expect(failed.statusCode).toBe(404)
    expect(await eventFor(String(failed.headers['x-request-id']))).toMatchObject({ action: 'adminUpdateContent', result: 'failed', statusCode: 404 })

    const read = await send({ method: 'GET', url: '/admin/tags', headers: admin.headers })
    expect(read.statusCode).toBe(200)
    await new Promise((resolve) => setTimeout(resolve, 200))
    expect(await db.adminAuditEvent.findFirst({ where: { requestId: String(read.headers['x-request-id']) } })).toBeNull()
    // Ordinary learner traffic is never audited.
    const learnerRoute = await send({ method: 'GET', url: '/progress', headers: learner.headers })
    await new Promise((resolve) => setTimeout(resolve, 200))
    expect(await db.adminAuditEvent.findFirst({ where: { requestId: String(learnerRoute.headers['x-request-id']) } })).toBeNull()
  })

  it('never trusts a client-supplied request id', async () => {
    const response = await send({ method: 'DELETE', url: '/admin/content/x', headers: { 'request-id': 'forged-id', 'x-request-id': 'forged-id' } })
    const id = String(response.headers['x-request-id'])
    expect(id).not.toBe('forged-id')
    expect((await eventFor(id))?.requestId).toBe(id)
    expect(await db.adminAuditEvent.findFirst({ where: { requestId: 'forged-id' } })).toBeNull()
  })

  it('is readable by administrators, newest first, filterable by result', async () => {
    const response = await send({ method: 'GET', url: '/admin/audit?result=denied&limit=5', headers: admin.headers })
    expect(response.statusCode).toBe(200)
    const entries = response.json().data.entries as Array<{ result: string; createdAt: string }>
    expect(entries.length).toBeGreaterThan(0)
    expect(entries.every((entry) => entry.result === 'denied')).toBe(true)
    for (let index = 1; index < entries.length; index += 1) expect(entries[index - 1]!.createdAt >= entries[index]!.createdAt).toBe(true)
    expect((await send({ method: 'GET', url: '/admin/audit', headers: learner.headers })).statusCode).toBe(403)
  })

  it('classifies results by status', () => {
    expect([200, 201, 204, 401, 403, 404, 409, 500].map(auditResult)).toEqual(['succeeded', 'succeeded', 'succeeded', 'denied', 'denied', 'failed', 'failed', 'failed'])
  })

  it('is append-only: no application code updates or deletes audit rows', () => {
    const roots = ['apps/server/src', 'packages/db/src', 'packages/db/prisma', 'scripts'].map((dir) => resolve(__dirname, '../../..', dir))
    const offenders: string[] = []
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const path = join(dir, name)
        if (statSync(path).isDirectory()) walk(path)
        else if (/\.(ts|mjs|js)$/.test(name) && !/\.test\./.test(name) && /adminAuditEvent\.(update|updateMany|upsert|delete|deleteMany)\b/.test(readFileSync(path, 'utf8'))) offenders.push(path)
      }
    }
    roots.forEach(walk)
    expect(offenders).toEqual([])
    const spec = readFileSync(resolve(__dirname, '../../../packages/api-spec/openapi.yaml'), 'utf8')
    const auditPath = spec.slice(spec.indexOf('  /admin/audit:'), spec.indexOf('\n  /', spec.indexOf('  /admin/audit:') + 5))
    expect(auditPath).not.toMatch(/^\s{4}(post|put|patch|delete):/m)
  })
})
