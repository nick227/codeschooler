import { randomBytes, randomUUID } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { listKnowledgeLessons, listTracks } from '@code-trainer/learning-engine'
import type { FastifyInstance } from 'fastify'
import { db } from '@code-trainer/db'
import { buildApp } from './app'
import { validateUsername } from './services/ProfileService'

const ids: string[] = []
const tag = randomBytes(3).toString('hex')

async function account(username: string, isPublic = true) {
  const user = await db.user.create({
    data: { email: `profile-${randomUUID()}@test.local`, passwordHash: 'x', displayName: 'Profile Test', username, isPublic },
  })
  ids.push(user.id)
  const token = randomBytes(24).toString('hex')
  await db.session.create({ data: { token, userId: user.id, expiresAt: new Date(Date.now() + 3600_000) } })
  return { id: user.id, headers: { authorization: `Bearer ${token}` } }
}

describe('profiles', () => {
  let app: FastifyInstance
  // The first profile read loads the whole curriculum (about 2 s locally, over 5 s on CI); do it here,
  // outside the 5 s test timeout.
  beforeAll(async () => {
    app = await buildApp()
    listTracks()
    listKnowledgeLessons()
  }, 30_000)
  afterAll(async () => {
    await db.session.deleteMany({ where: { userId: { in: ids } } })
    await db.user.deleteMany({ where: { id: { in: ids } } })
    await app.close()
  })

  it('validates and normalizes usernames', () => {
    expect(validateUsername(' Ada_Love-1 ')).toBe('ada_love-1')
    expect(validateUsername('nn')).toBe('nn')
    for (const bad of ['a', 'a'.repeat(21), 'has space', 'bad!', 'learn', 'admin', 42]) expect(() => validateUsername(bad)).toThrow()
  })

  it('provisions a username for a signed-in legacy account through /auth/me', async () => {
    const user = await db.user.create({
      data: { email: `legacy-${randomUUID()}@test.local`, passwordHash: 'x', displayName: `Legacy ${tag}`, username: null },
    })
    ids.push(user.id)
    const token = randomBytes(24).toString('hex')
    await db.session.create({ data: { token, userId: user.id, expiresAt: new Date(Date.now() + 3600_000) } })

    const response = await app.inject({ method: 'GET', url: '/auth/me', headers: { authorization: `Bearer ${token}` } })
    expect(response.statusCode).toBe(200)
    expect(response.json().data.username).toMatch(/^legacy/)
    expect(response.json().data.displayName).toBe(response.json().data.username)
    expect((await db.user.findUniqueOrThrow({ where: { id: user.id } })).username).toBe(response.json().data.username)
  })

  it('serves a public profile anonymously without leaking private fields', async () => {
    const name = `pub-${tag}`
    await account(name)
    const res = await app.inject({ method: 'GET', url: `/users/${name.toUpperCase()}` })
    expect(res.statusCode).toBe(200)
    const data = res.json().data
    expect(data.username).toBe(name)
    expect(data.isOwner).toBe(false)
    expect(data.activity).toMatchObject({ currentStreak: 0, activeDays: 0, interviewsCompleted: 0, lastActiveAt: null })
    expect(JSON.stringify(data)).not.toMatch(/email|passwordHash|role/i)
    expect(data).not.toHaveProperty('autoShareSolutions')
  })

  it('tells visitors a profile is private (403, distinct from a missing 404) and shows it to the owner', async () => {
    const name = `priv-${tag}`
    const owner = await account(name, false)
    const visitor = await app.inject({ method: 'GET', url: `/users/${name}` })
    expect(visitor.statusCode).toBe(403)
    expect(visitor.json()).toEqual({ error: 'This profile is private' })
    expect((await app.inject({ method: 'GET', url: `/users/nobody-${tag}` })).statusCode).toBe(404)
    const own = await app.inject({ method: 'GET', url: `/users/${name}`, headers: owner.headers })
    expect(own.statusCode).toBe(200)
    expect(own.json().data.isOwner).toBe(true)
    expect(own.json().data).not.toHaveProperty('autoShareSolutions')
  })

  it('lets the owner update settings, and rejects taken, reserved and unknown values', async () => {
    const a = await account(`own-a-${tag}`)
    const b = await account(`own-b-${tag}`)
    const patch = (headers: any, payload: any) => app.inject({ method: 'PATCH', url: '/me/profile', headers, payload })

    const ok = await patch(a.headers, { username: `New-${tag}`, avatarKey: 'owl', isPublic: false, autoShareSolutions: false })
    expect(ok.statusCode).toBe(200)
    expect(ok.json().data).toMatchObject({ username: `new-${tag}`, avatarKey: 'owl', isPublic: false, autoShareSolutions: true })

    expect((await patch(b.headers, { username: `new-${tag}` })).statusCode).toBe(409)
    expect((await patch(b.headers, { username: 'admin' })).statusCode).toBe(400)
    expect((await patch(b.headers, { avatarKey: 'nope' })).statusCode).toBe(400)
    expect((await app.inject({ method: 'PATCH', url: '/me/profile', payload: { isPublic: false } })).statusCode).toBe(401)
  })

  it('reports username availability', async () => {
    const a = await account(`avail-${tag}`)
    const check = async (username: string, headers?: any) => (await app.inject({ method: 'GET', url: `/usernames/available?username=${username}`, headers })).json().data.available
    expect(await check(`avail-${tag}`, a.headers)).toBe(true) // own name
    expect(await check(`avail-${tag}`)).toBe(false) // anonymous (registration): taken
    expect(await check(`free-${tag}`)).toBe(true)
  })

  it('registers with a chosen username (2+ chars) and rejects taken or missing ones', async () => {
    const name = `rg${randomBytes(2).toString('hex')}`
    const register = (username?: string) => app.inject({ method: 'POST', url: '/auth/register', payload: { email: `reg-${randomUUID()}@test.local`, password: 'long-enough-password', displayName: 'nn', ...(username ? { username } : {}) } })
    const ok = await register(name.toUpperCase())
    expect(ok.statusCode).toBe(201)
    expect(ok.json().data.username).toBe(name)
    expect(ok.json().data.displayName).toBe(ok.json().data.username)
    const user = await db.user.findUnique({ where: { username: name } })
    if (user) ids.push(user.id)
    expect((await register(name)).statusCode).toBe(409)
    expect((await register()).statusCode).toBe(400)
    expect((await register('admin')).statusCode).toBe(400)
  })
})
