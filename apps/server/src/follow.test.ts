import { randomBytes, randomUUID } from 'node:crypto'
import type { FastifyInstance } from 'fastify'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { db } from '@code-trainer/db'
import { buildApp } from './app'

vi.setConfig({ testTimeout: 20_000 })

const userIds: string[] = []
let app: FastifyInstance

async function createAccount(options: { isPublic?: boolean; suspended?: boolean } = {}) {
  const suffix = randomUUID()
  const username = `f-${suffix.slice(0, 10)}`
  const user = await db.user.create({
    data: {
      email: `follow-${suffix}@example.test`,
      passwordHash: 'x',
      displayName: username,
      username,
      isPublic: options.isPublic ?? true,
      suspendedAt: options.suspended ? new Date() : null,
    },
  })
  userIds.push(user.id)
  const token = randomBytes(24).toString('hex')
  await db.session.create({ data: { userId: user.id, token, expiresAt: new Date(Date.now() + 3_600_000) } })
  return { id: user.id, username, headers: { authorization: `Bearer ${token}` } }
}

describe('Follow routes', () => {
  beforeAll(async () => { app = await buildApp() })
  afterAll(async () => {
    await db.session.deleteMany({ where: { userId: { in: userIds } } })
    await db.user.deleteMany({ where: { id: { in: userIds } } })
    await app.close()
  })

  it('follows and unfollows idempotently and reports counts on the profile', async () => {
    const [viewer, author, other] = await Promise.all([createAccount(), createAccount(), createAccount()])
    const follow = () => app.inject({ method: 'POST', url: `/users/${author.username}/follow`, headers: viewer.headers })

    expect((await follow()).json().data).toEqual({ followerCount: 1, followingCount: 0, isFollowing: true })
    expect((await follow()).json().data).toEqual({ followerCount: 1, followingCount: 0, isFollowing: true })
    await app.inject({ method: 'POST', url: `/users/${author.username}/follow`, headers: other.headers })

    const asViewer = (await app.inject({ method: 'GET', url: `/users/${author.username}`, headers: viewer.headers })).json().data
    expect(asViewer).toMatchObject({ followerCount: 2, followingCount: 0, isFollowing: true })
    const anonymous = (await app.inject({ method: 'GET', url: `/users/${author.username}` })).json().data
    expect(anonymous).toMatchObject({ followerCount: 2, isFollowing: false })
    expect((await app.inject({ method: 'GET', url: `/users/${viewer.username}` })).json().data).toMatchObject({ followingCount: 1 })

    const unfollow = () => app.inject({ method: 'DELETE', url: `/users/${author.username}/follow`, headers: viewer.headers })
    expect((await unfollow()).json().data).toEqual({ followerCount: 1, followingCount: 0, isFollowing: false })
    expect((await unfollow()).statusCode).toBe(200)
  })

  it('refuses self, private, suspended, missing and anonymous follows', async () => {
    const [viewer, hidden, suspended] = await Promise.all([
      createAccount(),
      createAccount({ isPublic: false }),
      createAccount({ suspended: true }),
    ])
    const post = (username: string, headers?: Record<string, string>) =>
      app.inject({ method: 'POST', url: `/users/${username}/follow`, ...(headers ? { headers } : {}) })

    expect((await post(viewer.username, viewer.headers)).statusCode).toBe(400)
    expect((await post(hidden.username, viewer.headers)).statusCode).toBe(404)
    expect((await post(suspended.username, viewer.headers)).statusCode).toBe(404)
    expect((await post('nobody-here', viewer.headers)).statusCode).toBe(404)
    expect((await post(hidden.username)).statusCode).toBe(401)
  })

  it('stops new follows after the daily limit but still accepts repeats', async () => {
    const [viewer, target] = await Promise.all([createAccount(), createAccount()])
    const fillers = await Promise.all(Array.from({ length: 1 }, () => createAccount()))
    await db.userFollow.create({ data: { followerId: viewer.id, followingId: target.id } })
    const { DAILY_FOLLOW_LIMIT } = await import('./services/FollowService')
    // Fake earlier follows today by back-filling rows up to the limit.
    const extra = Array.from({ length: DAILY_FOLLOW_LIMIT - 1 }, () => ({ email: `fill-${randomUUID()}@example.test`, passwordHash: 'x', displayName: 'f' }))
    await db.user.createMany({ data: extra })
    const filled = await db.user.findMany({ where: { email: { in: extra.map((user) => user.email) } }, select: { id: true } })
    userIds.push(...filled.map((user) => user.id))
    await db.userFollow.createMany({ data: filled.map((user) => ({ followerId: viewer.id, followingId: user.id })) })

    expect((await app.inject({ method: 'POST', url: `/users/${fillers[0]!.username}/follow`, headers: viewer.headers })).statusCode).toBe(429)
    expect((await app.inject({ method: 'POST', url: `/users/${target.username}/follow`, headers: viewer.headers })).statusCode).toBe(200)
  })
})
