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
  return { id: user.id, headers: { authorization: `Bearer ${token}` } }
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
      payload: { title: 'Private profile', body: 'Not visible in the public river.' },
    })
    expect(privatePost.statusCode).toBe(403)

    const feed = await app.inject({ method: 'GET', url: '/community/entries?feed=true' })
    expect(feed.statusCode).toBe(200)
    expect(feed.json().data.items).toContainEqual(expect.objectContaining({
      id: entry.id,
      body: 'It usually points to the smallest broken assumption.',
    }))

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
})
