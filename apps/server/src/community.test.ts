import { randomBytes, randomUUID } from 'node:crypto'
import type { FastifyInstance } from 'fastify'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { db } from '@code-trainer/db'
import { buildApp } from './app'

// Activity cards in the feed resolve curriculum titles, so the first request may load the content cache.
vi.setConfig({ testTimeout: 20_000 })

const userIds: string[] = []
let app: FastifyInstance

async function createAccount(isPublic = true) {
  const suffix = randomUUID()
  const user = await db.user.create({
    data: {
      email: `community-api-${suffix}@example.test`,
      passwordHash: 'x',
      displayName: `community-${suffix}`,
      username: `c-${suffix.slice(0, 10)}`,
      isPublic,
    },
  })
  userIds.push(user.id)
  const token = randomBytes(24).toString('hex')
  await db.session.create({ data: { userId: user.id, token, expiresAt: new Date(Date.now() + 3_600_000) } })
  return { id: user.id, username: user.username!, headers: { authorization: `Bearer ${token}` } }
}

describe('Community HTTP routes', () => {
  beforeAll(async () => { app = await buildApp() })
  afterAll(async () => {
    await db.session.deleteMany({ where: { userId: { in: userIds } } })
    await db.user.deleteMany({ where: { id: { in: userIds } } })
    await app.close()
  })

  it('creates feed posts and supports likes and owner-moderated comments across the API', async () => {
    const author = await createAccount()
    const commenter = await createAccount()
    const privateUser = await createAccount(false)

    const created = await app.inject({
      method: 'POST',
      url: '/community/entries',
      headers: author.headers,
      payload: { title: 'Read the failing test first', body: 'It usually points to the smallest broken assumption.' },
    })
    expect(created.statusCode).toBe(201)
    const entry = created.json().data
    expect(entry).toMatchObject({
      kind: 'POST',
      title: 'Read the failing test first',
      body: 'It usually points to the smallest broken assumption.',
    })

    const privatePost = await app.inject({
      method: 'POST',
      url: '/community/entries',
      headers: privateUser.headers,
      payload: { title: 'Private profile', body: 'A private profile hides only the profile page.' },
    })
    expect(privatePost.statusCode).toBe(201)

    const feed = await app.inject({ method: 'GET', url: '/community/entries?feed=true' })
    expect(feed.statusCode).toBe(200)
    expect(feed.json().data.items).toContainEqual(expect.objectContaining({
      id: entry.id,
      body: 'It usually points to the smallest broken assumption.',
    }))
    expect(feed.json().data.items.map((item: { id: string }) => item.id)).toContain(privatePost.json().data.id)

    const commented = await app.inject({ method: 'GET', url: '/community/entries?feed=true&sort=comments&limit=1' })
    expect(commented.statusCode).toBe(200)
    const mine = await app.inject({ method: 'GET', url: '/community/entries?sort=mine', headers: author.headers })
    expect(mine.statusCode).toBe(200)
    expect(mine.json().data.items.map((item: { id: string }) => item.id)).toEqual([entry.id])
    expect((await app.inject({ method: 'GET', url: '/community/entries?sort=mine' })).statusCode).toBe(401)

    const liked = await app.inject({
      method: 'POST',
      url: `/community/entries/${entry.id}/like`,
      headers: commenter.headers,
    })
    expect(liked.statusCode).toBe(200)
    expect(liked.json().data).toEqual({ likeCount: 1, viewerHasLiked: true })

    const comment = await app.inject({
      method: 'POST',
      url: `/community/entries/${entry.id}/comments`,
      headers: commenter.headers,
      payload: { body: 'That is a useful habit.' },
    })
    expect(comment.statusCode).toBe(201)
    expect(comment.json().data).toMatchObject({ body: 'That is a useful habit.' })

    const comments = await app.inject({ method: 'GET', url: `/community/entries/${entry.id}/comments` })
    expect(comments.statusCode).toBe(200)
    expect(comments.json().data).toMatchObject({
      items: [{ id: comment.json().data.id, body: 'That is a useful habit.' }],
    })

    const entryOwnerDeletes = await app.inject({
      method: 'DELETE',
      url: `/community/entries/${entry.id}/comments/${comment.json().data.id}`,
      headers: author.headers,
    })
    expect(entryOwnerDeletes.statusCode).toBe(200)
    expect(entryOwnerDeletes.json().data.commentCount).toBe(0)
    expect((await app.inject({ method: 'GET', url: `/community/entries/${entry.id}` })).json().data.commentCount).toBe(0)
  })

  describe('wall posts', () => {
    const post = (headers: Record<string, string>, payload: Record<string, unknown>) =>
      app.inject({ method: 'POST', url: '/community/entries', headers, payload })
    const ids = (response: { json(): any }) => response.json().data.items.map((item: { id: string }) => item.id)

    it('lets a signed-in member post on another public profile, shown there with attribution and kept out of the feed', async () => {
      const owner = await createAccount()
      const visitor = await createAccount()

      const created = await post(visitor.headers, { targetUsername: owner.username, body: 'Great task board write-up.' })
      expect(created.statusCode).toBe(201)
      const entry = created.json().data
      expect(entry.author).toMatchObject({ username: visitor.username, isOwner: true })
      expect(entry.target).toMatchObject({ username: owner.username, isOwner: false })
      expect((await db.communityEntry.findUniqueOrThrow({ where: { id: entry.id } })).authorId).toBe(visitor.id)

      const ownerPosts = await app.inject({ method: 'GET', url: `/community/entries?authorUsername=${owner.username}&profileSection=posts` })
      expect(ownerPosts.statusCode).toBe(200)
      expect(ownerPosts.json().data.items).toEqual([expect.objectContaining({ id: entry.id, author: expect.objectContaining({ username: visitor.username }) })])
      // Not on the author's own profile, nor in either main list.
      expect(ids(await app.inject({ method: 'GET', url: `/community/entries?authorUsername=${visitor.username}&profileSection=posts` }))).not.toContain(entry.id)
      expect(ids(await app.inject({ method: 'GET', url: '/community/entries?feed=true&limit=50' }))).not.toContain(entry.id)
      expect(ids(await app.inject({ method: 'GET', url: '/community/entries?limit=50' }))).not.toContain(entry.id)

      // A private member may write on a public profile; their name shows there, and others can like and comment.
      const privateVisitor = await createAccount(false)
      const fromPrivate = await post(privateVisitor.headers, { targetUsername: owner.username, body: 'Hello from a private account.' })
      expect(fromPrivate.statusCode).toBe(201)
      expect(ids(await app.inject({ method: 'GET', url: `/community/entries?authorUsername=${owner.username}&profileSection=posts` }))).toContain(fromPrivate.json().data.id)
      expect((await app.inject({ method: 'GET', url: `/community/entries/${fromPrivate.json().data.id}` })).json().data.author.username).toBe(privateVisitor.username)
      expect((await app.inject({ method: 'POST', url: `/community/entries/${fromPrivate.json().data.id}/like`, headers: owner.headers })).statusCode).toBe(200)
      // ...and to the feed: being private hides only their profile page.
      expect((await post(privateVisitor.headers, { body: 'Feed post' })).statusCode).toBe(201)

      // Naming yourself is an ordinary post.
      const own = await post(visitor.headers, { targetUsername: visitor.username, body: 'My own note.' })
      expect(own.statusCode).toBe(201)
      expect(own.json().data.target).toBeNull()
    })

    it('refuses wall posts on private, suspended or missing profiles, and from anonymous callers', async () => {
      const visitor = await createAccount()
      const privateOwner = await createAccount(false)
      const suspended = await createAccount()
      await db.user.update({ where: { id: suspended.id }, data: { suspendedAt: new Date() } })

      for (const targetUsername of [privateOwner.username, suspended.username, 'nobody-here-xyz']) {
        expect((await post(visitor.headers, { targetUsername, body: 'Hello' })).statusCode, targetUsername).toBe(403)
      }
      expect((await post({}, { targetUsername: privateOwner.username, body: 'Hello' })).statusCode).toBe(401)
      expect(await db.communityEntry.count({ where: { targetUserId: { in: [privateOwner.id, suspended.id] } } })).toBe(0)
    })

    it('lets the profile owner and the author delete a wall post, and nobody else', async () => {
      const owner = await createAccount()
      const visitor = await createAccount()
      const stranger = await createAccount()
      const first = (await post(visitor.headers, { targetUsername: owner.username, body: 'First' })).json().data
      const second = (await post(visitor.headers, { targetUsername: owner.username, body: 'Second' })).json().data
      const remove = (id: string, headers: Record<string, string>) => app.inject({ method: 'DELETE', url: `/community/entries/${id}`, headers })

      expect((await remove(first.id, stranger.headers)).statusCode).toBe(404)
      expect((await remove(first.id, {})).statusCode).toBe(401)
      expect((await remove(first.id, owner.headers)).statusCode).toBe(204)
      expect((await remove(second.id, visitor.headers)).statusCode).toBe(204)
      expect(await db.communityEntry.count({ where: { id: { in: [first.id, second.id] } } })).toBe(0)
      expect((await remove(first.id, owner.headers)).statusCode).toBe(404)
    })
  })
})
