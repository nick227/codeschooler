import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import type { FastifyInstance } from 'fastify'
import { db } from '@code-trainer/db'
import { listTracks, listSectionsForTrack, listKnowledgeLessons, listProjects, getChallenge, LEGACY_CHALLENGE_ALIASES } from '@code-trainer/learning-engine'
import { buildApp } from './app'
import { syncVerifiedSolutionsForUser } from './services/verifiedSolutionSync'

vi.setConfig({ testTimeout: 20_000 })

const ids: string[] = []
async function account() {
  const username = `cp-${randomBytes(5).toString('hex')}`
  const user = await db.user.create({ data: { username, email: `${randomUUID()}@test.local`, passwordHash: 'x', displayName: 'Original name' } })
  ids.push(user.id)
  const token = randomBytes(24).toString('hex')
  await db.session.create({ data: { userId: user.id, token, expiresAt: new Date(Date.now() + 3600000) } })
  return { ...user, headers: { authorization: `Bearer ${token}` } }
}

describe('creator profiles', () => {
  let app: FastifyInstance
  beforeAll(async () => { app = await buildApp({ docs: false }) })
  afterAll(async () => {
    await db.draft.deleteMany({ where: { userId: { in: ids } } })
    await db.attempt.deleteMany({ where: { userId: { in: ids } } })
    await db.readingProgress.deleteMany({ where: { userId: { in: ids } } })
    await db.progress.deleteMany({ where: { userId: { in: ids } } })
    await db.session.deleteMany({ where: { userId: { in: ids } } })
    await db.user.deleteMany({ where: { id: { in: ids } } })
    await app.close()
  })
  it('uses one name for identity and URL and retains legacy field compatibility', async () => {
    const user = await account()
    const renamed = `${user.username}-new`
    const patch = (payload: object) => app.inject({ method: 'PATCH', url: '/me/profile', headers: user.headers, payload })
    expect((await patch({ username: renamed })).statusCode).toBe(200)
    expect((await db.user.findUniqueOrThrow({ where: { id: user.id } })).displayName).toBe(renamed)
    expect((await patch({ displayName: 'Maya Chen', headline: 'Building in public', bio: 'I teach React.', skills: [' React ', 'react', 'TypeScript'], links: { support: 'https://www.patreon.com/maya', website: 'https://example.com' } })).statusCode).toBe(200)
    const profile = (await app.inject({ method: 'GET', url: `/users/${renamed}` })).json().data
    expect(profile).toMatchObject({ displayName: renamed, skills: ['React', 'TypeScript'], headline: 'Building in public', links: { support: 'https://www.patreon.com/maya' } })
    expect(profile).not.toHaveProperty('autoShareSolutions')
    for (const payload of [{ links: { website: 'javascript:alert(1)' } }, { links: { website: 'https://person:password@example.com' } }, { skills: Array(7).fill('React') }, { headline: 'a'.repeat(121) }, { skills: ['  '] }]) {
      expect((await patch(payload)).statusCode).toBe(400)
    }
    expect((await patch({ headline: null, skills: [], links: {} })).statusCode).toBe(200)
  })
  it('generates canonical social links from handles and rejects URLs and path injection', async () => {
    const user = await account()
    const patch = (socialHandles: object) => app.inject({ method: 'PATCH', url: '/me/profile', headers: user.headers, payload: { socialHandles } })
    expect((await patch({ github: ' coder ', youtube: '@coder', patreon: 'coder', buymeacoffee: 'coder' })).statusCode).toBe(200)
    const get = async () => (await app.inject({ method: 'GET', url: `/users/${user.username}` })).json().data
    expect((await get()).links).toEqual({ github: 'https://github.com/coder', youtube: 'https://www.youtube.com/@coder', patreon: 'https://www.patreon.com/coder', buymeacoffee: 'https://buymeacoffee.com/coder' })
    for (const value of ['https://github.com/coder', '../coder', 'coder?x=1', 'coder#fragment', 'user/name', '%2F', 'a b']) {
      expect((await patch({ github: value })).statusCode).toBe(400)
    }
    expect((await patch({ github: '', youtube: '', patreon: '', buymeacoffee: '' })).statusCode).toBe(200)
    expect((await get()).links).toEqual({})
  })
  it('only features owned, published, visible entries and omits entries that later become hidden or deleted', async () => {
    const [owner, other] = await Promise.all([account(), account()])
    const entry = await db.communityEntry.create({ data: { authorId: owner.id, kind: 'POST', body: 'A useful guide' } })
    const pin = (headers: Record<string, string>, featuredEntryId: string | null) => app.inject({ method: 'PATCH', url: '/me/profile', headers, payload: { featuredEntryId } })
    expect((await pin(other.headers, entry.id)).statusCode).toBe(400)
    expect((await pin(owner.headers, entry.id)).statusCode).toBe(200)
    const get = async () => (await app.inject({ method: 'GET', url: `/users/${owner.username}` })).json().data
    expect((await get()).featuredEntryId).toBe(entry.id)
    await db.communityEntry.update({ where: { id: entry.id }, data: { isHidden: true } })
    expect((await get()).featuredEntryId).toBeNull()
    expect((await pin(owner.headers, entry.id)).statusCode).toBe(400)
    await db.communityEntry.delete({ where: { id: entry.id } })
    expect((await get()).featuredEntryId).toBeNull()
    expect((await pin(owner.headers, null)).statusCode).toBe(200)
  })
  it('paginates author content without duplicates, partitions media, and enforces privacy', async () => {
    const [owner, other] = await Promise.all([account(), account()])
    const at = new Date('2026-12-01T00:00:00Z')
    await db.communityEntry.createMany({ data: [
      ...Array.from({ length: 3 }, (_, i) => ({ authorId: owner.id, kind: 'POST' as const, body: `Text ${i}`, createdAt: at })),
      { authorId: owner.id, kind: 'POST', body: 'Video', meta: { media: [{ type: 'youtube', url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', videoId: 'dQw4w9WgXcQ' }] } },
      { authorId: owner.id, kind: 'POST', body: 'Image', meta: { media: [{ type: 'image', url: 'https://example.com/image.png' }] } },
      { authorId: owner.id, kind: 'POST', body: 'Hidden', isHidden: true },
      { authorId: owner.id, kind: 'POST', body: 'Unpublished', isPublished: false },
      { authorId: other.id, kind: 'POST', body: 'Other author' },
    ] })
    const base = `/community/entries?authorUsername=${owner.username}&profileSection=posts&limit=2`
    const first = (await app.inject({ method: 'GET', url: base })).json().data
    expect(first.items).toHaveLength(2)
    const second = (await app.inject({ method: 'GET', url: `${base}&cursor=${first.nextCursor}` })).json().data
    expect(second.items).toHaveLength(2)
    expect(new Set([...first.items, ...second.items].map((item: { id: string }) => item.id)).size).toBe(4)
    expect(second.nextCursor).toBeNull()
    const ranked = (await app.inject({ method: 'GET', url: `${base}&sort=top` })).json().data
    expect(ranked.items.every((item: { media: Array<{ type: string }> }) => item.media.every((media) => media.type !== 'youtube'))).toBe(true)
    const mine = (await app.inject({ method: 'GET', url: `${base}&sort=mine`, headers: other.headers })).json().data
    expect(mine.items).toHaveLength(0)
    const media = (await app.inject({ method: 'GET', url: `/community/entries?authorUsername=${owner.username}&profileSection=media` })).json().data
    expect(media.items.map((item: { body: string }) => item.body)).toEqual(['Video'])
    await db.user.update({ where: { id: owner.id }, data: { isPublic: false } })
    expect((await app.inject({ method: 'GET', url: base })).statusCode).toBe(404)
    const owned = await app.inject({ method: 'GET', url: base, headers: owner.headers })
    expect(owned.statusCode).toBe(200)
    expect(owned.json().data.items).toHaveLength(2)
    await db.user.update({ where: { id: owner.id }, data: { suspendedAt: new Date() } })
    expect((await app.inject({ method: 'GET', url: base, headers: owner.headers })).statusCode).toBe(404)
  })
  it('counts each current curriculum exercise once, including legacy aliases', async () => {
    const owner = await account()
    const [oldId, currentId] = Object.entries(LEGACY_CHALLENGE_ALIASES)[0]!
    await db.progress.createMany({ data: [oldId, currentId].map((challengeId) => ({ userId: owner.id, challengeId, status: 'COMPLETED' as const })) })
    const profile = (await app.inject({ method: 'GET', url: `/users/${owner.username}` })).json().data
    const track = listTracks().find((track) => listSectionsForTrack(track.id).some((section) => section.lessons.some((lesson) => lesson.challenges.some((challenge) => challenge.id === currentId))))!
    const total = new Set(listSectionsForTrack(track.id).flatMap((section) => section.lessons.flatMap((lesson) => lesson.challenges.map((challenge) => challenge.id)))).size
    expect(profile.learningProgress.challenges.completed).toBe(1)
    expect(profile.learningProgress.projects).toEqual({ completed: 0, total: listProjects().filter((project) => project.application && project.milestones.length).length })
    expect(profile.curriculumProgress).toContainEqual({ id: track.id, title: track.title, sectionId: track.sectionIds[0], completed: 1, total })
  })
  it('counts only current published lessons marked read, not visits or retired lessons', async () => {
    const owner = await account()
    const lessons = listKnowledgeLessons()
    const now = new Date()
    await db.readingProgress.createMany({ data: [
      { userId: owner.id, lessonId: lessons[0]!.id, lessonRevision: 1, firstVisitedAt: now, lastVisitedAt: now, readAt: now },
      { userId: owner.id, lessonId: lessons[1]!.id, lessonRevision: 1, firstVisitedAt: now, lastVisitedAt: now, visits: 3 },
      { userId: owner.id, lessonId: 'retired-profile-lesson', lessonRevision: 1, firstVisitedAt: now, lastVisitedAt: now, readAt: now },
    ] })
    const response = await app.inject({ method: 'GET', url: `/users/${owner.username}` })
    expect(response.json().data.learningProgress.knowledge).toEqual({ read: 1, total: lessons.length })
  })

  it('hides a private profile and its sections, but not what the member shared in Community', async () => {
    const [owner, visitor] = await Promise.all([account(), account()])
    const entry = await db.communityEntry.create({ data: { authorId: owner.id, kind: 'CHALLENGE_SOLUTION', curriculumId: 'js-create-variable-004', snapshot: { source: 'private code' }, showInFeed: true } })
    const otherPost = await db.communityEntry.create({ data: { authorId: visitor.id, kind: 'POST', body: 'Public post' } })
    await db.communityComment.create({ data: { entryId: otherPost.id, authorId: owner.id, body: 'Private author comment' } })
    await db.communityComment.create({ data: { entryId: entry.id, authorId: visitor.id, body: 'Entry comment' } })
    await app.inject({ method: 'PATCH', url: '/me/profile', headers: owner.headers, payload: { featuredEntryId: entry.id, isPublic: false } })
    // The profile page and its sections are hidden from everyone else...
    for (const url of [`/users/${owner.username}`]) {
      expect((await app.inject({ method: 'GET', url })).statusCode).toBe(403)
      expect((await app.inject({ method: 'GET', url, headers: visitor.headers })).statusCode).toBe(403)
    }
    for (const url of [`/community/entries?authorUsername=${owner.username}&profileSection=created`, `/community/entries?authorUsername=${owner.username}&profileSection=media`]) {
      expect((await app.inject({ method: 'GET', url })).statusCode).toBe(404)
      expect((await app.inject({ method: 'GET', url, headers: visitor.headers })).statusCode).toBe(404)
    }
    // ...but the member's entries and comments stay visible under their name.
    for (const url of [`/community/entries/${entry.id}`, `/community/entries/${entry.id}/comments`]) {
      expect((await app.inject({ method: 'GET', url })).statusCode).toBe(200)
    }
    const publicComments = (await app.inject({ method: 'GET', url: `/community/entries/${otherPost.id}/comments` })).json().data.items
    expect(publicComments).toMatchObject([{ body: 'Private author comment', author: { username: owner.username } }])
    const feed = (await app.inject({ method: 'GET', url: '/community/entries?feed=true&limit=50' })).json().data.items
    expect(feed.some((item: { id: string }) => item.id === entry.id)).toBe(true)
    expect((await app.inject({ method: 'GET', url: `/community/entries/${entry.id}`, headers: owner.headers })).statusCode).toBe(200)
    await app.inject({ method: 'PATCH', url: `/community/entries/${entry.id}`, headers: owner.headers, payload: { isPublished: false } })
    await app.inject({ method: 'PATCH', url: '/me/profile', headers: owner.headers, payload: { isPublic: true } })
    expect((await app.inject({ method: 'GET', url: `/community/entries/${entry.id}` })).statusCode).toBe(404)
    expect((await db.communityEntry.findUniqueOrThrow({ where: { id: entry.id } })).isPublished).toBe(false)
  })

  it('recovers a legacy verified draft once and preserves unpublishing and unmatched drafts', async () => {
    const owner = await account()
    await db.user.update({ where: { id: owner.id }, data: { autoShareSolutions: false } })
    const challenge = getChallenge('js-create-variable-004')!
    const source = challenge.authoring.referenceSolution
    await db.draft.create({ data: { userId: owner.id, challengeId: challenge.id, contentRevision: challenge.revision, source, clientUpdatedAt: new Date() } })
    await syncVerifiedSolutionsForUser(owner.id)
    expect(await db.communityEntry.count({ where: { authorId: owner.id } })).toBe(0)
    await db.attempt.create({ data: { userId: owner.id, clientAttemptId: randomUUID(), challengeId: challenge.id, sourceHash: createHash('sha256').update(source).digest('hex'), passed: true, checksTotal: 1, checksPassed: 1, hintsUsed: 0, durationMs: 1 } })
    await syncVerifiedSolutionsForUser(owner.id)
    await syncVerifiedSolutionsForUser(owner.id)
    const entries = await db.communityEntry.findMany({ where: { authorId: owner.id } })
    expect(entries).toHaveLength(1)
    expect(entries[0]!.snapshot).toEqual({ source })
    await db.communityEntry.update({ where: { id: entries[0]!.id }, data: { isPublished: false } })
    await syncVerifiedSolutionsForUser(owner.id)
    expect((await db.communityEntry.findUniqueOrThrow({ where: { id: entries[0]!.id } })).isPublished).toBe(false)
  })

})
