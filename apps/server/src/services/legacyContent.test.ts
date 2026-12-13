import { randomUUID } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { db } from '@code-trainer/db'
import { getChallenge, getProject, LEGACY_CHALLENGE_ALIASES, LEGACY_PROJECT_HOMES } from '@code-trainer/learning-engine'
import { ContentService } from './ContentService'
import { ProgressService } from './ProgressService'

describe('retired thin projects (P16)', () => {
  const content = new ContentService()

  it('no longer ship as projects, and aliases point at real Learn challenges', () => {
    for (const projectId of Object.keys(LEGACY_PROJECT_HOMES)) expect(getProject(projectId)).toBeUndefined()
    for (const [legacy, target] of Object.entries(LEGACY_CHALLENGE_ALIASES)) {
      expect(getChallenge(legacy), legacy).toBeUndefined()
      expect(content.getLegacyLocation(legacy)).toMatchObject({ challengeId: target })
    }
  })

  it('moved challenges keep their ids and resolve to their new lessons', () => {
    expect(content.getLegacyLocation('js-project-status-show-001')).toEqual({ trackId: 'javascript-fundamentals', sectionId: 'dom-and-browser', challengeId: 'js-project-status-show-001' })
    expect(content.getLegacyLocation('js-project-test-runner-003')).toMatchObject({ sectionId: 'testing-fundamentals' })
    expect(content.getLegacyLocation('js-project-cache-ttl-004')).toMatchObject({ sectionId: 'performance-and-complexity' })
  })

  it('resolves retired project pages and legacy interview ids, and 404s the rest', () => {
    expect(content.getLegacyLocation('js-project-test-harness')).toEqual({ trackId: 'javascript-fundamentals', sectionId: 'testing-fundamentals' })
    expect(content.getLegacyLocation('js-test-assert-080')).toMatchObject({ challengeId: 'js-test-assert-080' })
    expect(() => content.getLegacyLocation('js-project-tip-calculator')).toThrow()
  })
})

describe('legacy progress continuity', () => {
  const progress = new ProgressService()
  let userId = ''

  beforeAll(async () => {
    const user = await db.user.create({ data: { email: `legacy-${randomUUID()}@example.test`, passwordHash: 'x', displayName: 'Legacy' } })
    userId = user.id
    await db.progress.create({ data: { userId, challengeId: 'js-project-cache-kv-001', status: 'COMPLETED', attemptCount: 1, hintsUsed: 0, xpAwarded: 25, completedAt: new Date() } })
    await db.xPEvent.create({ data: { userId, type: 'CHALLENGE_COMPLETE', amount: 25, challengeId: 'js-project-cache-kv-001' } })
  })

  afterAll(async () => {
    const where = { userId }
    await db.learningEvidence.deleteMany({ where })
    await db.xPEvent.deleteMany({ where })
    await db.masteryRecord.deleteMany({ where })
    await db.progress.deleteMany({ where })
    await db.attempt.deleteMany({ where })
    await db.user.delete({ where: { id: userId } })
  })

  it('keeps the legacy row and projects its completion onto the aliased Learn challenge', async () => {
    const rows = await progress.listProgress(userId)
    expect(rows.find((row) => row.challengeId === 'js-project-cache-kv-001')).toMatchObject({ status: 'COMPLETED', xpAwarded: 25 })
    expect(rows.find((row) => row.challengeId === 'js-data-kv-089')).toMatchObject({ status: 'COMPLETED', xpAwarded: 0 })
  })

  it('does not reward the same lesson twice when the aliased challenge is completed', async () => {
    const challenge = getChallenge('js-data-kv-089')!
    const reference = (challenge as unknown as { authoring?: { referenceSolution?: string } }).authoring?.referenceSolution
    expect(reference, 'js-data-kv-089 needs a reference solution').toBeTruthy()
    const result = await progress.submitAttempt(userId, {
      challengeId: challenge.id,
      clientAttemptId: randomUUID(),
      source: reference!,
      hintsUsed: 0,
      durationMs: 1000,
    })
    expect(result.newlyCompleted).toBe(true)
    expect(result.xpJustAwarded).toBe(0)
    const total = await db.xPEvent.aggregate({ where: { userId }, _sum: { amount: true } })
    expect(total._sum.amount).toBe(25)
    const rows = await progress.listProgress(userId)
    expect(rows.filter((row) => row.challengeId === 'js-data-kv-089')).toHaveLength(1)
  })
})
