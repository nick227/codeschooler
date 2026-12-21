import { randomUUID } from 'node:crypto'
import { afterEach, describe, expect, it } from 'vitest'
import { db } from '@code-trainer/db'
import posts from '../../../../content/community/autoposts.json'
import { communityAutoPostInterval, publishDueCommunityPost } from './communityAutoPosts'
import { CommunityService } from './CommunityService'
import { parseYouTubeVideoId } from './communityActivity'

const where = { rollupKey: { startsWith: 'system:autopost:' } }
const userIds: string[] = []
afterEach(async () => {
  await db.communityEntry.deleteMany({ where })
  await db.user.deleteMany({ where: { id: { in: userIds } } })
})

describe('Community auto-posts', () => {
  it('ships unique permanent ids and valid video metadata', () => {
    expect(new Set(posts.map((post) => post.id)).size).toBe(posts.length)
    for (const post of posts) {
      expect(post.id).toMatch(/^[a-z0-9-]+$/)
      for (const media of post.media ?? []) expect(parseYouTubeVideoId(media.url)).toBe(media.videoId)
    }
  })

  it('is off by default and validates the configured frequency', () => {
    expect(communityAutoPostInterval({})).toBeNull()
    expect(communityAutoPostInterval({ COMMUNITY_AUTOPOST_ENABLED: 'true' })).toBe(1440 * 60_000)
    expect(communityAutoPostInterval({ COMMUNITY_AUTOPOST_ENABLED: 'true', COMMUNITY_AUTOPOST_INTERVAL_MINUTES: '1' })).toBe(60_000)
    for (const value of ['0', '-1', '1.5', '', 'oops', 'Infinity']) {
      expect(() => communityAutoPostInterval({ COMMUNITY_AUTOPOST_ENABLED: 'true', COMMUNITY_AUTOPOST_INTERVAL_MINUTES: value })).toThrow()
    }
  })

  it('publishes once across concurrent checks, respects persisted timing, and never catches up in a burst or repeats exhausted content', async () => {
    const now = new Date('2026-12-20T00:00:00Z')
    const attempts = await Promise.allSettled([
      publishDueCommunityPost(60_000, now),
      publishDueCommunityPost(60_000, now),
    ])
    expect(attempts.some((attempt) => attempt.status === 'fulfilled' && attempt.value === posts[0]!.id)).toBe(true)
    expect(await db.communityEntry.count({ where })).toBe(1)
    await db.communityEntry.updateMany({ where, data: { isHidden: true } })
    expect(await publishDueCommunityPost(60_000, new Date(now.getTime() + 59_999))).toBeNull()
    const later = new Date(now.getTime() + 86400_000)
    expect(await publishDueCommunityPost(60_000, later)).toBe(posts[1]!.id)
    expect(await publishDueCommunityPost(60_000, later)).toBeNull()
    for (let i = 2; i < posts.length; i++) {
      expect(await publishDueCommunityPost(60_000, new Date(later.getTime() + i * 60_000))).toBe(posts[i]!.id)
    }
    expect(await publishDueCommunityPost(60_000, new Date(later.getTime() + 86400_000))).toBeNull()
    expect(await db.communityEntry.count({ where })).toBe(posts.length)
  })

  it('renders through the existing feed projection and supports likes and comments without a fake user', async () => {
    await publishDueCommunityPost(60_000)
    const row = await db.communityEntry.findFirstOrThrow({ where })
    const user = await db.user.create({ data: { email: `autopost-${randomUUID()}@example.test`, passwordHash: 'x', displayName: 'Auto post tester', username: `auto-${randomUUID().slice(0, 8)}` } })
    userIds.push(user.id)
    const service = new CommunityService()
    const detail = await service.getDetail(row.id, user.id)
    expect(detail).toMatchObject({ kind: 'POST', author: null, title: posts[0]!.title })
    expect(await service.like(user.id, row.id)).toMatchObject({ likeCount: 1 })
    await service.createComment(user.id, row.id, { body: 'Explicit conversion makes the intent clearer.' })
    expect((await service.listComments(row.id, user.id)).items).toHaveLength(1)
  })
})
