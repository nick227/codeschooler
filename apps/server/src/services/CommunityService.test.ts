import { randomUUID } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { db } from '@code-trainer/db'
import { cumulativeSolutionFiles, getChallenge, getProject } from '@code-trainer/learning-engine'
import { autoPublishChallengeSolution, autoPublishProjectSolution, CommunityService } from './CommunityService'
import { hashProjectCommunityContent } from './communityContent'
import { ACTIVITY_COOLDOWN_MINUTES, recordActivity, rollupKeyFor } from './communityActivity'

vi.setConfig({ testTimeout: 20_000 })

const challengeId = 'js-create-variable-004'
const challenge = getChallenge(challengeId)!
const userIds: string[] = []
const usernames = new Set<string>()
const service = new CommunityService()

async function createUser(options: { isPublic?: boolean; autoShareSolutions?: boolean } = {}) {
  const suffix = randomUUID()
  const user = await db.user.create({
    data: {
      email: `community-${suffix}@example.test`,
      passwordHash: 'x',
      displayName: `community-${suffix}`,
      username: `c-${suffix.slice(0, 10)}`,
      isPublic: options.isPublic ?? true,
      autoShareSolutions: options.autoShareSolutions ?? true,
    },
  })
  userIds.push(user.id)
  if (user.username) usernames.add(user.username)
  return user
}

/** Only entries by this file's users, so a local database with other solutions does not change the counts. */
function ours<T extends { author: { username: string | null } | null }>(items: T[]) {
  return items.filter((entry) => entry.author?.username && usernames.has(entry.author.username))
}

describe('CommunityService', () => {
  let ownerId: string
  let likerId: string
  let privateId: string
  let entryId: string

  beforeAll(async () => {
    const [owner, liker, privateUser] = await Promise.all([
      createUser(),
      createUser(),
      createUser({ isPublic: false }),
    ])
    ownerId = owner.id
    likerId = liker.id
    privateId = privateUser.id
  })

  afterAll(async () => {
    await db.progress.deleteMany({ where: { userId: { in: userIds } } })
    await db.user.deleteMany({ where: { id: { in: userIds } } })
  })

  it('stores verified snapshots independently of privacy and the deprecated flag, without duplicates', async () => {
    const createdAt = new Date('2026-12-19T12:00:00.000Z')
    await db.$transaction((tx) => autoPublishChallengeSolution(tx, ownerId, challengeId, challenge.authoring.referenceSolution, createdAt))
    await db.$transaction((tx) => autoPublishChallengeSolution(tx, ownerId, challengeId, challenge.authoring.referenceSolution, createdAt))
    await db.$transaction((tx) => autoPublishChallengeSolution(tx, privateId, challengeId, challenge.authoring.referenceSolution, createdAt))
    const optedOut = await createUser({ autoShareSolutions: false })
    await db.$transaction((tx) => autoPublishChallengeSolution(tx, optedOut.id, challengeId, challenge.authoring.referenceSolution, createdAt))

    const entries = await db.communityEntry.findMany({ where: { authorId: { in: [ownerId, privateId, optedOut.id] } } })
    expect(entries).toHaveLength(3)
    expect(entries.find((entry) => entry.authorId === ownerId)).toMatchObject({
      authorId: ownerId,
      kind: 'CHALLENGE_SOLUTION',
      curriculumId: challengeId,
      matchesReference: true,
      showInFeed: false,
      snapshot: { source: challenge.authoring.referenceSolution },
    })
    entryId = entries.find((entry) => entry.authorId === ownerId)!.id
  })

  it('returns metadata without snapshots, supports idempotent likes, and keeps private members\' entries visible', async () => {
    const page = await service.list({ kind: 'CHALLENGE_SOLUTION', curriculumId: challengeId }, likerId)
    expect(ours(page.items)).toHaveLength(3)
    expect(page.items.find((entry) => entry.id === entryId)).toMatchObject({
      id: entryId,
      matchesReference: true,
      viewerHasLiked: false,
      author: { isOwner: false },
    })
    expect(page.items[0]).not.toHaveProperty('snapshot')

    expect(await service.like(likerId, entryId)).toMatchObject({ likeCount: 1, viewerHasLiked: true })
    expect(await service.like(likerId, entryId)).toMatchObject({ likeCount: 1, viewerHasLiked: true })
    expect(await service.unlike(likerId, entryId)).toMatchObject({ likeCount: 0, viewerHasLiked: false })
    expect(await service.unlike(likerId, entryId)).toMatchObject({ likeCount: 0, viewerHasLiked: false })
    await expect(service.like(ownerId, entryId)).rejects.toMatchObject({ statusCode: 400 })

    // A private profile hides only the profile page; suspension hides the member's entries.
    await db.user.update({ where: { id: ownerId }, data: { isPublic: false } })
    expect(ours((await service.list({ kind: 'CHALLENGE_SOLUTION', curriculumId: challengeId })).items)).toHaveLength(3)
    expect((await service.getDetail(entryId)).id).toBe(entryId)
    await db.user.update({ where: { id: ownerId }, data: { isPublic: true, suspendedAt: new Date() } })
    expect(ours((await service.list({ kind: 'CHALLENGE_SOLUTION', curriculumId: challengeId })).items)).toHaveLength(2)
    await expect(service.getDetail(entryId)).rejects.toMatchObject({ statusCode: 404 })
    expect((await service.getDetail(entryId, ownerId)).isPublished).toBe(true)
    await db.user.update({ where: { id: ownerId }, data: { suspendedAt: null } })
  })

  it('uses stable keyset cursors for newest and most-liked ordering', async () => {
    const suffix = randomUUID()
    const curriculumId = `pagination-${suffix}`
    const createdAt = new Date('2026-12-19T12:00:00.000Z')
    const ids = [`${suffix}-a`, `${suffix}-b`, `${suffix}-c`]
    await db.communityEntry.createMany({
      data: [
        { id: ids[0], kind: 'CHALLENGE_SOLUTION', curriculumId, authorId: ownerId, contentHash: `${suffix}-a`, createdAt, activityAt: createdAt },
        { id: ids[1], kind: 'CHALLENGE_SOLUTION', curriculumId, authorId: ownerId, contentHash: `${suffix}-b`, createdAt, activityAt: createdAt },
        { id: ids[2], kind: 'CHALLENGE_SOLUTION', curriculumId, authorId: ownerId, contentHash: `${suffix}-c`, createdAt: new Date(createdAt.getTime() - 1), activityAt: new Date(createdAt.getTime() - 1) },
      ],
    })
    await db.communityEntry.update({ where: { id: ids[0] }, data: { likeCount: 1 } })
    await db.communityEntry.update({ where: { id: ids[1] }, data: { likeCount: 1 } })
    await db.communityEntry.update({ where: { id: ids[2] }, data: { likeCount: 5 } })

    const query = { kind: 'CHALLENGE_SOLUTION' as const, curriculumId, limit: 2 }
    const firstPage = await service.list(query)
    expect(firstPage.items.map((item) => item.id)).toEqual([ids[1], ids[0]])
    expect(firstPage.nextCursor).toEqual(expect.any(String))
    expect(firstPage).not.toHaveProperty('totalCount')
    const secondPage = await service.list({ ...query, cursor: firstPage.nextCursor! })
    expect(secondPage.items.map((item) => item.id)).toEqual([ids[2]])
    expect(secondPage.nextCursor).toBeNull()

    const topPage = await service.list({ ...query, sort: 'top', limit: 1 })
    expect(topPage.items.map((item) => item.id)).toEqual([ids[2]])
    const nextTopPage = await service.list({ ...query, sort: 'top', limit: 1, cursor: topPage.nextCursor! })
    expect(nextTopPage.items.map((item) => item.id)).toEqual([ids[1]])
    const lastTopPage = await service.list({ ...query, sort: 'top', limit: 1, cursor: nextTopPage.nextCursor! })
    expect(lastTopPage.items.map((item) => item.id)).toEqual([ids[0]])
    await expect(service.list({ ...query, cursor: 'not-a-cursor' })).rejects.toMatchObject({ statusCode: 400 })
  })

  it('paginates most-commented and Mine with count, time and ID ties', async () => {
    const suffix = randomUUID()
    const curriculumId = `sort-${suffix}`
    const createdAt = new Date('2026-12-19T12:00:00.000Z')
    const ids = ['a', 'b', 'c', 'd'].map((id) => `${suffix}-${id}`)
    await db.communityEntry.createMany({ data: ids.map((id, index) => ({
      id, kind: 'CHALLENGE_SOLUTION', curriculumId,
      authorId: index === 3 ? likerId : ownerId,
      contentHash: id, commentCount: index === 2 ? 5 : 2, likeCount: index,
      createdAt: index === 0 ? new Date(createdAt.getTime() - 1) : createdAt,
      snapshot: { source: 'omitted from lists' },
    })) })
    const query = { kind: 'CHALLENGE_SOLUTION' as const, curriculumId, limit: 1 }
    for (const [sort, expected] of [
      ['comments', [ids[2], ids[3], ids[1], ids[0]]],
      ['mine', [ids[2], ids[1], ids[0]]],
    ] as const) {
      let cursor: string | undefined
      for (const id of expected) {
        const page = await service.list({ ...query, sort, cursor }, ownerId)
        expect(page.items.map((item) => item.id)).toEqual([id])
        expect(page.items[0]).toMatchObject({ likeCount: expect.any(Number), commentCount: expect.any(Number) })
        expect(page.items[0]).not.toHaveProperty('snapshot')
        expect(page.items[0]).not.toHaveProperty('comments')
        cursor = page.nextCursor ?? undefined
      }
      expect(cursor).toBeUndefined()
    }
    await expect(service.list({ ...query, sort: 'mine' })).rejects.toMatchObject({ statusCode: 401 })
    const first = await service.list({ ...query, sort: 'comments' }, ownerId)
    await expect(service.list({ ...query, sort: 'top', cursor: first.nextCursor! })).rejects.toMatchObject({ statusCode: 400 })
    await db.communityEntry.delete({ where: { id: ids[2] } })
    const next = await service.list({ ...query, sort: 'comments', cursor: first.nextCursor! }, ownerId)
    expect(next.items.map((item) => item.id)).toEqual([ids[3]])
  })

  it('paginates comments with tied timestamps after the cursor comment is deleted', async () => {
    const post = await service.createPost(ownerId, { title: 'Pagination', body: 'Comment cursor regression' })
    const suffix = randomUUID()
    const ids = ['a', 'b', 'c'].map((id) => `${suffix}-${id}`)
    await db.communityComment.createMany({ data: ids.map((id) => ({
      id, entryId: post.id, authorId: ownerId, body: id, createdAt: new Date('2026-12-19T12:00:00.000Z'),
    })) })
    const first = await service.listComments(post.id, ownerId, { limit: 2 })
    expect(first.items.map((item) => item.id)).toEqual(ids.slice(0, 2))
    expect(first.nextCursor).toEqual(expect.any(String))
    await db.communityComment.delete({ where: { id: ids[1] } })
    const second = await service.listComments(post.id, ownerId, { limit: 2, cursor: first.nextCursor! })
    expect(second.items.map((item) => item.id)).toEqual([ids[2]])
    expect(second.nextCursor).toBeNull()
    await expect(service.listComments(post.id, ownerId, { cursor: 'invalid' })).rejects.toMatchObject({ statusCode: 400 })
  })

  it('lets only the owner change title and publication state, and promotes custom titles into the future feed', async () => {
    await expect(service.updateOwnedEntry(likerId, entryId, { title: 'Not mine' })).rejects.toMatchObject({ statusCode: 404 })
    const renamed = await service.updateOwnedEntry(ownerId, entryId, { title: 'A readable approach' })
    expect(renamed).toMatchObject({ title: 'A readable approach', hasCustomTitle: true, isPublished: true })
    expect((await service.list({ kind: 'CHALLENGE_SOLUTION', curriculumId: challengeId, feed: true })).items).toHaveLength(1)

    const reset = await service.updateOwnedEntry(ownerId, entryId, { title: null })
    expect(reset).toMatchObject({ title: expect.stringContaining(challenge.title), hasCustomTitle: false })
    expect((await service.list({ kind: 'CHALLENGE_SOLUTION', curriculumId: challengeId, feed: true })).items).toHaveLength(0)

    await service.updateOwnedEntry(ownerId, entryId, { isPublished: false })
    await expect(service.getDetail(entryId)).rejects.toMatchObject({ statusCode: 404 })
    expect((await service.getDetail(entryId, ownerId)).isPublished).toBe(false)
  })

  it('publishes a deduplicated multi-file Project snapshot only after every milestone is complete', async () => {
    const project = getProject('js-project-click-counter')!
    const projectOwner = await createUser()
    const files = cumulativeSolutionFiles(project, project.milestones.length - 1)
      .filter((file) => !file.path.startsWith('/__checks__/'))
    const milestoneData = project.milestones.map((milestone, index) => ({
      userId: projectOwner.id,
      challengeId: milestone.challenge.id,
      status: index === project.milestones.length - 1 ? 'IN_PROGRESS' as const : 'COMPLETED' as const,
      attemptCount: 1,
      hintsUsed: 0,
      xpAwarded: 0,
      ...(index === project.milestones.length - 1 ? {} : { completedAt: new Date() }),
    }))
    await db.progress.createMany({ data: milestoneData })

    await db.$transaction((tx) => autoPublishProjectSolution(
      tx,
      projectOwner.id,
      project.milestones.at(-1)!.challenge.id,
      files,
      new Date('2026-12-19T12:00:00.000Z'),
    ))
    expect(await db.communityEntry.count({ where: { authorId: projectOwner.id } })).toBe(0)

    await db.progress.update({
      where: { userId_challengeId: { userId: projectOwner.id, challengeId: project.milestones.at(-1)!.challenge.id } },
      data: { status: 'COMPLETED', completedAt: new Date() },
    })
    const publish = () => db.$transaction((tx) => autoPublishProjectSolution(
      tx,
      projectOwner.id,
      project.milestones.at(-1)!.challenge.id,
      [...files].reverse(),
      new Date('2026-12-19T12:00:00.000Z'),
    ))
    await publish()
    await publish()

    const entries = await db.communityEntry.findMany({ where: { authorId: projectOwner.id } })
    expect(entries).toHaveLength(1)
    expect(entries[0]).toMatchObject({
      kind: 'PROJECT_SOLUTION',
      curriculumId: project.id,
      contentHash: hashProjectCommunityContent(files),
      matchesReference: true,
      showInFeed: false,
      snapshot: { files: [...files].sort((left, right) => left.path < right.path ? -1 : left.path > right.path ? 1 : 0), entryFile: project.application!.entry.js },
    })
  })

  it('creates feed posts and updates comment counts transactionally for authors and entry owners', async () => {
    const post = await service.createPost(ownerId, { title: 'A useful debugging clue', body: 'Check the event target first.' })
    expect(post).toMatchObject({ kind: 'POST', title: 'A useful debugging clue', body: 'Check the event target first.' })
    expect((await service.list({ feed: true })).items.map((item) => item.id)).toContain(post.id)
    // Private members post to the feed too; only their profile page is hidden.
    const privatePost = await service.createPost(privateId, { body: 'From a private profile' })
    expect((await service.list({ feed: true })).items.map((item) => item.id)).toContain(privatePost.id)

    const first = await service.createComment(likerId, post.id, { body: 'That helped me too.' })
    expect((await service.getDetail(post.id)).commentCount).toBe(1)
    expect((await service.listComments(post.id)).items).toMatchObject([{ id: first.id, body: 'That helped me too.' }])
    await service.deleteComment(ownerId, post.id, first.id)
    expect((await service.getDetail(post.id)).commentCount).toBe(0)

    const second = await service.createComment(ownerId, post.id, { body: 'One more detail.' })
    await service.deleteComment(ownerId, post.id, second.id)
    expect((await service.getDetail(post.id)).commentCount).toBe(0)
  })

  it('creates titled or untitled posts with validated YouTube media and curriculum links', async () => {
    const post = await service.createPost(ownerId, {
      body: 'Watch this first.',
      media: [{ type: 'youtube', url: 'https://youtu.be/dQw4w9WgXcQ?t=3' }],
      link: { kind: 'challenge', id: challengeId },
    })
    expect(post).toMatchObject({
      kind: 'POST',
      title: null,
      hasCustomTitle: false,
      media: [{ type: 'youtube', videoId: 'dQw4w9WgXcQ', url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' }],
      link: { kind: 'challenge', id: challengeId, title: challenge.title, href: expect.stringMatching(new RegExp(`^/learn/.+/${challengeId}$`)) },
      activity: null,
    })
    const listed = (await service.list({ feed: true })).items.find((item) => item.id === post.id)
    expect(listed?.media).toHaveLength(1)

    await expect(service.createPost(ownerId, { media: [{ type: 'youtube', url: 'https://evil.example/watch?v=dQw4w9WgXcQ' }] }))
      .rejects.toMatchObject({ statusCode: 400 })
    await expect(service.createPost(ownerId, { body: 'x', link: { kind: 'challenge', id: 'missing-challenge' } }))
      .rejects.toMatchObject({ statusCode: 400 })
    await expect(service.createPost(ownerId, { title: 'Only a title' })).rejects.toMatchObject({ statusCode: 400 })
    const imagePost = await service.createPost(ownerId, { media: [{ type: 'image', url: 'https://images.example.test/diagram.png' }] })
    expect(imagePost.media).toEqual([{ type: 'image', url: 'https://images.example.test/diagram.png' }])
    for (const url of ['http://images.example.test/a.png', 'https://images.example.test/page.html', 'https://user:pw@images.example.test/a.png']) {
      await expect(service.createPost(ownerId, { media: [{ type: 'image', url }] })).rejects.toMatchObject({ statusCode: 400 })
    }
  })

  it('groups completions into one daily rollup with at most three recent active actors', async () => {
    const at = new Date('2026-12-19T09:00:00.000Z')
    const rollupKey = rollupKeyFor('challenge_solved', challengeId, at)
    await db.communityEntry.deleteMany({ where: { rollupKey } })
    try {
      const actors = await Promise.all([createUser(), createUser(), createUser(), createUser()])
      const subject = { kind: 'challenge' as const, id: challengeId }
      for (const [index, actor] of actors.entries()) {
        await recordActivity({ event: 'challenge_solved', subject, actorId: actor.id, at: new Date(at.getTime() + index * 1000) })
      }
      await recordActivity({ event: 'challenge_solved', subject, actorId: privateId, at: new Date(at.getTime() + 10_000) })

      const rows = await db.communityEntry.findMany({ where: { rollupKey } })
      expect(rows).toHaveLength(1)
      // Every event counts, but within the cooldown the card keeps its place in the river.
      expect(rows[0]).toMatchObject({ kind: 'ACTIVITY', authorId: null, eventCount: 5, activityAt: at })

      const item = (await service.list({ feed: true, kind: 'ACTIVITY', curriculumId: challengeId })).items.find((entry) => entry.id === rows[0]!.id)
      expect(item).toMatchObject({
        author: null,
        activity: {
          event: 'challenge_solved',
          count: 5,
          subject: { kind: 'challenge', id: challengeId, title: challenge.title },
          // A private member is still named; their profile page is what stays hidden.
          actors: [await db.user.findUniqueOrThrow({ where: { id: privateId } }), actors[3]!, actors[2]!].map((actor) => ({ username: actor.username, avatarKey: null })),
        },
      })
      expect((await service.list({ sort: 'top', kind: 'ACTIVITY' })).items).toHaveLength(0)
      await expect(service.like(likerId, rows[0]!.id)).rejects.toMatchObject({ statusCode: 404 })
    } finally {
      await db.communityEntry.deleteMany({ where: { rollupKey } })
    }
  })

  it('moves a busy rollup back up only once per cooldown', async () => {
    const at = new Date('2026-12-19T09:00:00.000Z')
    const rollupKey = rollupKeyFor('challenge_solved', challengeId, at)
    await db.communityEntry.deleteMany({ where: { rollupKey } })
    const subject = { kind: 'challenge' as const, id: challengeId }
    const minutes = (count: number) => new Date(at.getTime() + count * 60_000)
    try {
      await recordActivity({ event: 'challenge_solved', subject, at })
      await recordActivity({ event: 'challenge_solved', subject, at: minutes(ACTIVITY_COOLDOWN_MINUTES - 1) })
      expect(await db.communityEntry.findUnique({ where: { rollupKey } })).toMatchObject({ eventCount: 2, activityAt: at })

      await recordActivity({ event: 'challenge_solved', subject, at: minutes(ACTIVITY_COOLDOWN_MINUTES) })
      expect(await db.communityEntry.findUnique({ where: { rollupKey } })).toMatchObject({ eventCount: 3, activityAt: minutes(ACTIVITY_COOLDOWN_MINUTES) })

      // An event that arrives late (an older timestamp) never moves the card back down.
      await recordActivity({ event: 'challenge_solved', subject, at: minutes(5) })
      expect(await db.communityEntry.findUnique({ where: { rollupKey } })).toMatchObject({ eventCount: 4, activityAt: minutes(ACTIVITY_COOLDOWN_MINUTES) })
    } finally {
      await db.communityEntry.deleteMany({ where: { rollupKey } })
    }
  })
})
