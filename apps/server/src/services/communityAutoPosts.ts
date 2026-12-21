import type { FastifyInstance } from 'fastify'
import { db, Prisma } from '@code-trainer/db'
import posts from '../../../../content/community/autoposts.json'

const PREFIX = 'system:autopost:'
const POLL_MS = 60_000

/** Permanent content ids and publication times are the schedule's durable state. */
export async function publishDueCommunityPost(intervalMs: number, now = new Date()): Promise<string | null> {
  return db.$transaction(async (tx) => {
    const published = await tx.communityEntry.findMany({
      where: { rollupKey: { startsWith: PREFIX } },
      select: { rollupKey: true, createdAt: true },
      orderBy: { createdAt: 'desc' },
    })
    if (published[0] && now.getTime() - published[0].createdAt.getTime() < intervalMs) return null
    const used = new Set(published.map((post) => post.rollupKey))
    const next = posts.find((post) => !used.has(`${PREFIX}${post.id}`))
    if (!next) return null
    await tx.communityEntry.create({
      data: {
        kind: 'POST',
        rollupKey: `${PREFIX}${next.id}`,
        title: next.title,
        hasCustomTitle: true,
        body: next.body,
        meta: { media: next.media ?? [] },
        showInFeed: true,
        createdAt: now,
        activityAt: now,
      },
    })
    return next.id
  // Serializes the due check and insert across API instances. Conflicts retry on the next tick.
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable })
}

export function communityAutoPostInterval(env: NodeJS.ProcessEnv): number | null {
  if (env.COMMUNITY_AUTOPOST_ENABLED !== 'true') return null
  const minutes = Number(env.COMMUNITY_AUTOPOST_INTERVAL_MINUTES ?? '1440')
  if (!Number.isSafeInteger(minutes) || minutes < 1 || !Number.isSafeInteger(minutes * 60_000)) {
    throw new Error('COMMUNITY_AUTOPOST_INTERVAL_MINUTES must be a positive integer')
  }
  return minutes * 60_000
}

/** No queue or extra process: one non-overlapping check per minute while the API is up. */
export function startCommunityAutoPosts(server: FastifyInstance): void {
  const intervalMs = communityAutoPostInterval(process.env)
  if (intervalMs === null) return
  let running: Promise<void> | undefined
  const timer = setInterval(() => {
    if (running) return
    running = publishDueCommunityPost(intervalMs)
      .then((id) => { if (id) server.log.info({ postId: id }, 'Community auto-post published') })
      .catch((error: unknown) => server.log.error({ err: error }, 'Community auto-post failed; will retry next minute'))
      .finally(() => { running = undefined })
  }, POLL_MS)
  timer.unref()
  server.addHook('onClose', async () => {
    clearInterval(timer)
    await running
  })
  server.log.info({ intervalMinutes: intervalMs / 60_000 }, 'Community auto-post timer enabled')
}
