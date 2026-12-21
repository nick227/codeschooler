import { randomBytes, randomUUID } from 'node:crypto'
import type { FastifyInstance } from 'fastify'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { db } from '@code-trainer/db'
import { buildApp } from './app'
import { dailyPrompt, resetPublicRailsCache } from './services/RailsService'

vi.setConfig({ testTimeout: 20_000 })

const userIds: string[] = []
let app: FastifyInstance

async function createAccount(isPublic = true) {
  const suffix = randomUUID()
  const username = `r-${suffix.slice(0, 10)}`
  const user = await db.user.create({
    data: { email: `rails-${suffix}@example.test`, passwordHash: 'x', displayName: username, username, isPublic },
  })
  userIds.push(user.id)
  const token = randomBytes(24).toString('hex')
  await db.session.create({ data: { userId: user.id, token, expiresAt: new Date(Date.now() + 3_600_000) } })
  return { id: user.id, username, headers: { authorization: `Bearer ${token}` } }
}

describe('Community rails', () => {
  beforeAll(async () => { app = await buildApp() })
  afterAll(async () => {
    await db.progress.deleteMany({ where: { userId: { in: userIds } } })
    await db.communityEntry.deleteMany({ where: { authorId: { in: userIds } } })
    await db.session.deleteMany({ where: { userId: { in: userIds } } })
    await db.user.deleteMany({ where: { id: { in: userIds } } })
    await app.close()
  })

  it('serves the featured picks publicly with a cache header', async () => {
    const response = await app.inject({ method: 'GET', url: '/community/rails' })
    expect(response.statusCode).toBe(200)
    expect(response.headers['cache-control']).toBe('public, max-age=300')
    expect(response.json().data.featured.map((item: { kind: string }) => item.kind)).toEqual(['challenge', 'project', 'knowledge', 'interview'])
  })

  it('features active public members, a daily prompt and recent code, and marks members the viewer follows', async () => {
    const [viewer, active, quietPrivate] = await Promise.all([createAccount(), createAccount(), createAccount(false)])
    await db.communityEntry.createMany({ data: Array.from({ length: 10 }, (_, index) => ({ kind: 'POST' as const, authorId: active.id, body: `Post ${index}`, showInFeed: true })) })
    await db.communityEntry.create({ data: {
      kind: 'CHALLENGE_SOLUTION', authorId: active.id, curriculumId: 'js-create-variable-004', title: 'Create a Score',
      snapshot: { source: 'let score = 0\nscore += 10\nscore += 5\nconsole.log(score)\n' }, showInFeed: false,
    } })
    await db.userFollow.create({ data: { followerId: viewer.id, followingId: active.id } })
    resetPublicRailsCache()

    const rails = (await app.inject({ method: 'GET', url: '/community/rails' })).json().data
    expect(rails.members).toContainEqual({ username: active.username, avatarKey: null, stat: '10 posts' })
    expect(rails.members.map((member: { username: string }) => member.username)).not.toContain(quietPrivate.username)
    expect(rails.prompt).toEqual(expect.objectContaining({ href: '/interview', text: expect.any(String) }))
    expect(rails.code).toEqual(expect.objectContaining({
      author: { username: active.username, avatarKey: null },
      title: 'Create a Score',
      excerpt: 'let score = 0\nscore += 10\nscore += 5\nconsole.log(score)',
    }))

    const mine = (await app.inject({ method: 'GET', url: '/community/me/rails', headers: viewer.headers })).json().data
    expect(mine.followedMembers).toEqual([active.username])
  })

  it('rotates the discussion prompt daily and keeps it short', () => {
    const today = dailyPrompt(new Date('2026-12-20T12:00:00Z'))
    const tomorrow = dailyPrompt(new Date('2026-12-21T12:00:00Z'))
    expect(today?.text.length).toBeLessThanOrEqual(160)
    expect(dailyPrompt(new Date('2026-12-20T23:59:00Z'))).toEqual(today)
    expect(tomorrow?.id).not.toBe(today?.id)
  })

  it('builds the personal rail from counts, unfinished work and followed authors only', async () => {
    const [viewer, author, hidden, fan] = await Promise.all([createAccount(), createAccount(), createAccount(), createAccount()])
    expect((await app.inject({ method: 'GET', url: '/community/me/rails' })).statusCode).toBe(401)

    await db.userFollow.createMany({ data: [
      { followerId: viewer.id, followingId: author.id },
      { followerId: viewer.id, followingId: hidden.id },
      { followerId: fan.id, followingId: viewer.id },
    ] })
    await db.progress.create({ data: { userId: viewer.id, challengeId: 'js-create-variable-004', status: 'IN_PROGRESS' } })
    await db.communityEntry.create({ data: { kind: 'POST', authorId: author.id, body: 'Shipped a tiny parser today', showInFeed: true } })
    await db.communityEntry.create({ data: { kind: 'POST', authorId: hidden.id, body: 'Hidden author post', showInFeed: true } })
    // Only suspension hides a member's posts; a private profile does not.
    await db.user.update({ where: { id: hidden.id }, data: { suspendedAt: new Date() } })

    const response = await app.inject({ method: 'GET', url: '/community/me/rails', headers: viewer.headers })
    expect(response.statusCode).toBe(200)
    expect(response.headers['cache-control']).toBe('private, no-store')
    const rails = response.json().data
    expect(rails.profile).toEqual({ username: viewer.username, avatarKey: null, followerCount: 1, followingCount: 1 })
    expect(rails.continue).toEqual([expect.objectContaining({ kind: 'challenge', id: 'js-create-variable-004' })])
    expect(rails.startHere).toBeNull()
    const fresh = (await app.inject({ method: 'GET', url: '/community/me/rails', headers: fan.headers })).json().data
    expect(fresh.continue).toEqual([])
    expect(fresh.startHere).toEqual(expect.objectContaining({ kind: 'challenge', href: expect.stringMatching(/^\/learn\//) }))
    expect(rails.followingActivity).toEqual([
      expect.objectContaining({ author: { username: author.username, avatarKey: null }, text: 'Shipped a tiny parser today' }),
    ])
  })
})
