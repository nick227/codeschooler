import { randomUUID } from 'node:crypto'
import { db, Prisma } from '@code-trainer/db'
import {
  getChallengeContext,
  getProjectMilestoneByChallenge,
  listKnowledgeLessons,
  loadCommunityAnnouncements,
  resolveCurriculumLink,
} from '@code-trainer/learning-engine'

export type CommunityLinkKind = 'challenge' | 'project' | 'knowledge'
export type CommunityActivityEvent = 'challenge_solved' | 'project_completed' | 'knowledge_published'

export interface CommunityLink {
  kind: CommunityLinkKind
  id: string
  title: string
  href: string
}

export interface CommunityMedia {
  type: 'youtube' | 'image'
  url: string
  videoId?: string
}

/** List-time JSON kept on CommunityEntry.meta. Heavy code snapshots stay in `snapshot`. */
export interface PostMeta {
  media?: CommunityMedia[]
  link?: { kind: CommunityLinkKind; id: string }
}

export interface ActivityMeta {
  event: CommunityActivityEvent
  subject: { kind: CommunityLinkKind; id: string }
  /** Most recent public actors first; at most MAX_SAMPLE_ACTORS. Resolved to usernames at read time. */
  actorIds: string[]
}

export const MAX_SAMPLE_ACTORS = 3

/** An official note from content/community/announcements.yaml, stored as an ACTIVITY row. */
export interface AnnouncementMeta {
  event: 'announcement'
  announcement: { id: string; title: string; body: string; href: string | null; linkLabel: string }
}

export function isAnnouncementMeta(meta: unknown): meta is AnnouncementMeta {
  return Boolean(meta && typeof meta === 'object' && (meta as { event?: unknown }).event === 'announcement')
}

const ANNOUNCEMENT_PREFIX = 'system:announcement:'

/**
 * Makes the river's announcement rows match announcements.yaml: new ids are posted at their publishedAt,
 * edited ones are updated in place, removed ones are unpublished.
 */
export async function syncCommunityAnnouncements(items = loadCommunityAnnouncements()): Promise<void> {
  for (const item of items) {
    const at = new Date(`${item.publishedAt}T12:00:00Z`)
    const meta: AnnouncementMeta = {
      event: 'announcement',
      announcement: { id: item.id, title: item.title, body: item.body, href: item.href ?? null, linkLabel: item.linkLabel ?? 'Open' },
    }
    await db.communityEntry.upsert({
      where: { rollupKey: `${ANNOUNCEMENT_PREFIX}${item.id}` },
      create: {
        kind: 'ACTIVITY',
        rollupKey: `${ANNOUNCEMENT_PREFIX}${item.id}`,
        eventCount: 0,
        meta: meta as unknown as Prisma.InputJsonValue,
        isPublished: true,
        showInFeed: true,
        createdAt: at,
        activityAt: at,
      },
      update: { meta: meta as unknown as Prisma.InputJsonValue, isPublished: true, createdAt: at, activityAt: at },
    })
  }
  await db.communityEntry.updateMany({
    where: {
      rollupKey: { startsWith: ANNOUNCEMENT_PREFIX, notIn: items.map((item) => `${ANNOUNCEMENT_PREFIX}${item.id}`) },
      isPublished: true,
    },
    data: { isPublished: false },
  })
}

const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/

/** Extracts the 11-character video id from a youtube.com or youtu.be URL; null for anything else. */
export function parseYouTubeVideoId(input: string): string | null {
  let url: URL
  try {
    url = new URL(input.trim())
  } catch {
    return null
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null
  const host = url.hostname.replace(/^(www\.|m\.|music\.)/, '')
  let id: string | null = null
  if (host === 'youtu.be') id = url.pathname.split('/')[1] ?? null
  else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    if (url.pathname === '/watch') id = url.searchParams.get('v')
    else {
      const match = /^\/(?:embed|shorts|live|v)\/([^/]+)/.exec(url.pathname)
      id = match?.[1] ?? null
    }
  }
  return id && YOUTUBE_ID.test(id) ? id : null
}

const IMAGE_PATH = /\.(?:png|jpe?g|gif|webp|avif)$/i

/** A hot-linked image: an https URL whose path ends in an image extension; null otherwise. */
export function normalizeImageUrl(input: string): string | null {
  let url: URL
  try {
    url = new URL(input.trim())
  } catch {
    return null
  }
  if (url.protocol !== 'https:' || url.username || url.password || !IMAGE_PATH.test(url.pathname)) return null
  return url.toString().length <= 2048 ? url.toString() : null
}

/** Resolves a curriculum reference to a title and route; null when it no longer exists. */
export function resolveCommunityLink(kind: CommunityLinkKind, id: string): CommunityLink | null {
  const link = resolveCurriculumLink(kind, id)
  return link ? { kind, id, title: link.title, href: link.href } : null
}

export function utcDay(at: Date): string {
  return at.toISOString().slice(0, 10)
}

export function rollupKeyFor(event: CommunityActivityEvent, subjectId: string, at: Date): string {
  return event === 'knowledge_published'
    ? `system:${event}:${subjectId}`
    : `system:${event}:${subjectId}:${utcDay(at)}`
}

/** A rollup moves back to the top of the river at most this often; its count still rises with every event. */
export const ACTIVITY_COOLDOWN_MINUTES = 60

/**
 * Groups one server-verified event into its rollup row: one INSERT … ON DUPLICATE KEY UPDATE
 * increments eventCount, so 1,200 solves are one card, not 1,200 rows. activityAt (the river's order)
 * moves up only when the last move is older than the cooldown, so a busy card cannot hold the top.
 */
export async function recordActivity(input: {
  event: CommunityActivityEvent
  subject: { kind: CommunityLinkKind; id: string }
  actorId?: string
  at: Date
  client?: Prisma.TransactionClient | typeof db
}): Promise<void> {
  const client = input.client ?? db
  const rollupKey = rollupKeyFor(input.event, input.subject.id, input.at)
  const meta: ActivityMeta = { event: input.event, subject: input.subject, actorIds: [] }
  await client.$executeRaw`
    INSERT INTO CommunityEntry
      (id, kind, curriculumId, authorId, rollupKey, eventCount, meta, isPublished, isHidden, showInFeed,
       likeCount, commentCount, matchesReference, hasCustomTitle, activityAt, createdAt, updatedAt)
    VALUES
      (${randomUUID()}, 'ACTIVITY', ${input.subject.id}, NULL, ${rollupKey}, 1, ${JSON.stringify(meta)}, true, false, true,
       0, 0, false, false, ${input.at}, ${input.at}, ${input.at})
    ON DUPLICATE KEY UPDATE
      eventCount = eventCount + 1,
      activityAt = IF(VALUES(activityAt) >= activityAt + INTERVAL ${ACTIVITY_COOLDOWN_MINUTES} MINUTE, VALUES(activityAt), activityAt),
      updatedAt = VALUES(updatedAt)`
  if (!input.actorId) return

  const actor = await client.user.findUnique({
    where: { id: input.actorId },
    select: { username: true, isPublic: true, suspendedAt: true },
  })
  if (!actor?.username || !actor.isPublic || actor.suspendedAt) return
  const row = await client.communityEntry.findUnique({ where: { rollupKey }, select: { id: true, meta: true } })
  if (!row) return
  const current = (row.meta ?? meta) as unknown as ActivityMeta
  const actorIds = [input.actorId, ...(current.actorIds ?? []).filter((id) => id !== input.actorId)].slice(0, MAX_SAMPLE_ACTORS)
  await client.communityEntry.update({
    where: { id: row.id },
    data: { meta: { ...current, actorIds } as unknown as Prisma.InputJsonObject },
  })
}

/** Called after a newly completed, server-verified attempt. Best effort: never fails the attempt. */
export async function recordCompletionActivity(userId: string, challengeId: string, at: Date): Promise<void> {
  const owner = getProjectMilestoneByChallenge(challengeId)
  if (owner) {
    const project = owner.project
    const completed = await db.progress.count({
      where: {
        userId,
        challengeId: { in: project.milestones.map((milestone) => milestone.challenge.id) },
        status: 'COMPLETED',
      },
    })
    if (completed !== project.milestones.length) return
    await recordActivity({ event: 'project_completed', subject: { kind: 'project', id: project.id }, actorId: userId, at })
    return
  }
  if (!getChallengeContext(challengeId)) return
  await recordActivity({ event: 'challenge_solved', subject: { kind: 'challenge', id: challengeId }, actorId: userId, at })
}

/**
 * Startup sync. Emits one knowledge_published card per newly shipped Knowledge lesson (content is
 * YAML, so "published" means "first seen by this server"). The first sync records the existing
 * library silently so a fresh deploy does not flood the river. Also aligns legacy rows with the
 * river model: activityAt mirrors createdAt and uncustomised solutions live in rollups, not the feed.
 */
export async function syncCommunityActivity(now = new Date()): Promise<{ published: number }> {
  await syncCommunityAnnouncements()
  await db.communityEntry.updateMany({
    where: { kind: { in: ['CHALLENGE_SOLUTION', 'PROJECT_SOLUTION'] }, hasCustomTitle: false, showInFeed: true },
    data: { showInFeed: false },
  })

  const lessons = listKnowledgeLessons()
  const keys = lessons.map((lesson) => rollupKeyFor('knowledge_published', lesson.id, now))
  const existing = await db.communityEntry.findMany({
    where: { rollupKey: { startsWith: 'system:knowledge_published:' } },
    select: { rollupKey: true },
  })
  const seen = new Set(existing.map((row) => row.rollupKey))
  const baseline = existing.length === 0
  const fresh = lessons.filter((_, index) => !seen.has(keys[index]!))
  if (fresh.length === 0) return { published: 0 }
  await db.communityEntry.createMany({
    data: fresh.map((lesson) => ({
      kind: 'ACTIVITY' as const,
      curriculumId: lesson.id,
      rollupKey: rollupKeyFor('knowledge_published', lesson.id, now),
      eventCount: 1,
      meta: { event: 'knowledge_published', subject: { kind: 'knowledge', id: lesson.id }, actorIds: [] },
      isPublished: !baseline,
      showInFeed: true,
      activityAt: now,
      createdAt: now,
    })),
    skipDuplicates: true,
  })
  return { published: baseline ? 0 : fresh.length }
}
