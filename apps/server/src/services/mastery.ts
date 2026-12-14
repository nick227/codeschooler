import { randomUUID } from 'node:crypto'
import type { Prisma } from '@code-trainer/db'

/**
 * Records one piece of mastery evidence for a skill in a single atomic statement.
 *
 * A read-then-upsert races when several answers for the same skill are graded at
 * once (a Knowledge quiz checks every question in parallel): both requests see no
 * row, both insert, and one fails on the (userId, skillId) unique key. MySQL's
 * INSERT … ON DUPLICATE KEY UPDATE resolves that inside the database and keeps the
 * highest score without trusting a stale read.
 */
export async function recordMasteryEvidence(tx: Prisma.TransactionClient, userId: string, skillId: string, score: number) {
  await tx.$executeRaw`
    INSERT INTO MasteryRecord (id, userId, skillId, masteryScore, evidenceCount, createdAt, updatedAt)
    VALUES (${randomUUID()}, ${userId}, ${skillId}, ${score}, 1, NOW(3), NOW(3))
    ON DUPLICATE KEY UPDATE
      masteryScore = GREATEST(masteryScore, VALUES(masteryScore)),
      evidenceCount = evidenceCount + 1,
      updatedAt = NOW(3)`
}

/** Records evidence for several skills, always locking rows in the same order so concurrent writers cannot deadlock on each other. */
export async function recordMasteryEvidenceForSkills(tx: Prisma.TransactionClient, userId: string, skillIds: readonly string[], score: number) {
  for (const skillId of [...new Set(skillIds)].sort()) {
    await recordMasteryEvidence(tx, userId, skillId, score)
  }
}

/** True for MySQL deadlocks and lock-wait timeouts, which InnoDB expects the caller to retry. */
export function isRetryableLockError(error: unknown) {
  const e = error as { code?: string; meta?: { code?: string } }
  return e?.code === 'P2034' || e?.meta?.code === '1213' || e?.meta?.code === '1205'
}

export async function withLockRetry<T>(run: () => Promise<T>, attempts = 3): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await run()
    } catch (error) {
      if (attempt >= attempts || !isRetryableLockError(error)) throw error
      await new Promise((resolve) => setTimeout(resolve, 20 * attempt + Math.random() * 30))
    }
  }
}
