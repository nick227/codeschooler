import { randomUUID } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { db } from '@code-trainer/db'
import { cumulativeSolutionFiles, getChallenge, getProject } from '@code-trainer/learning-engine'
import { autoPublishChallengeSolution, autoPublishProjectSolution, CommunityService } from './CommunityService'
import { hashProjectCommunityContent } from './communityContent'

vi.setConfig({ testTimeout: 20_000 })

const challengeId = 'js-create-variable-004'
const challenge = getChallenge(challengeId)!
const userIds: string[] = []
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
  return user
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

  it('auto-publishes only for public users who have sharing enabled and deduplicates identical source', async () => {
    const createdAt = new Date('2026-12-19T12:00:00.000Z')
    await db.$transaction((tx) => autoPublishChallengeSolution(tx, ownerId, challengeId, challenge.authoring.referenceSolution, createdAt))
    await db.$transaction((tx) => autoPublishChallengeSolution(tx, ownerId, challengeId, challenge.authoring.referenceSolution, createdAt))
    await db.$transaction((tx) => autoPublishChallengeSolution(tx, privateId, challengeId, challenge.authoring.referenceSolution, createdAt))
    const optedOut = await createUser({ autoShareSolutions: false })
    await db.$transaction((tx) => autoPublishChallengeSolution(tx, optedOut.id, challengeId, challenge.authoring.referenceSolution, createdAt))

    const entries = await db.communityEntry.findMany({ where: { authorId: { in: [ownerId, privateId, optedOut.id] } } })
    expect(entries).toHaveLength(1)
    expect(entries[0]).toMatchObject({
      authorId: ownerId,
      kind: 'CHALLENGE_SOLUTION',
      curriculumId: challengeId,
      matchesReference: true,
      showInFeed: false,
      snapshot: { source: challenge.authoring.referenceSolution },
    })
    entryId = entries[0]!.id
  })

  it('returns metadata without snapshots, supports idempotent likes, and hides private profiles', async () => {
    const page = await service.list({ kind: 'CHALLENGE_SOLUTION', curriculumId: challengeId }, likerId)
    expect(page.items).toHaveLength(1)
    expect(page.items[0]).toMatchObject({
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

    await db.user.update({ where: { id: ownerId }, data: { isPublic: false } })
    expect((await service.list({ kind: 'CHALLENGE_SOLUTION', curriculumId: challengeId })).items).toHaveLength(0)
    await expect(service.getDetail(entryId)).rejects.toMatchObject({ statusCode: 404 })
    expect((await service.getDetail(entryId, ownerId)).isPublished).toBe(true)
    await db.user.update({ where: { id: ownerId }, data: { isPublic: true } })
  })

  it('uses stable keyset cursors for newest and most-liked ordering', async () => {
    const suffix = randomUUID()
    const curriculumId = `pagination-${suffix}`
    const createdAt = new Date('2026-12-19T12:00:00.000Z')
    const ids = [`${suffix}-a`, `${suffix}-b`, `${suffix}-c`]
    await db.communityEntry.createMany({
      data: [
        { id: ids[0], kind: 'CHALLENGE_SOLUTION', curriculumId, authorId: ownerId, contentHash: `${suffix}-a`, createdAt },
        { id: ids[1], kind: 'CHALLENGE_SOLUTION', curriculumId, authorId: ownerId, contentHash: `${suffix}-b`, createdAt },
        { id: ids[2], kind: 'CHALLENGE_SOLUTION', curriculumId, authorId: ownerId, contentHash: `${suffix}-c`, createdAt: new Date(createdAt.getTime() - 1) },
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
    await expect(service.createPost(privateId, { title: 'Private note', body: 'Not public' })).rejects.toMatchObject({ statusCode: 403 })

    const first = await service.createComment(likerId, post.id, { body: 'That helped me too.' })
    expect((await service.getDetail(post.id)).commentCount).toBe(1)
    expect((await service.listComments(post.id)).items).toMatchObject([{ id: first.id, body: 'That helped me too.' }])
    await service.deleteComment(ownerId, post.id, first.id)
    expect((await service.getDetail(post.id)).commentCount).toBe(0)

    const second = await service.createComment(ownerId, post.id, { body: 'One more detail.' })
    await service.deleteComment(ownerId, post.id, second.id)
    expect((await service.getDetail(post.id)).commentCount).toBe(0)
  })
})
