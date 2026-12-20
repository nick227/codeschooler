import { createHash } from 'node:crypto'
import { db, Prisma, type Attempt, type MasteryRecord, type Progress, type XPEvent } from '@code-trainer/db'
import { recordMasteryEvidenceForSkills } from './mastery'
import {
  getChallenge,
  LEGACY_CHALLENGE_ALIASES,
  legacyAliasesFor,
  getProjectMilestoneByChallenge,
  milestoneEvaluatePath,
  projectRuntimeDefinition,
} from '@code-trainer/learning-engine'
import {
  assertLearnerFiles,
  resolveProjectEvaluationSource,
  type ProjectFileEntry,
} from '@code-trainer/project-runtime'
import { AuthoritativeEvaluationService, compileTypeScriptProject } from './AuthoritativeEvaluationService'
import { autoPublishChallengeSolution, autoPublishProjectSolution } from './CommunityService'
import { recordCompletionActivity } from './communityActivity'
import { prepareProjectSource, type PreparedSource } from '@code-trainer/evaluators'

const XP_PER_LEVEL = 100
const GUIDED_PRACTICE_STEP = 0.15
const GUIDED_PRACTICE_CAP = 0.6

export interface AttemptInput {
  clientAttemptId: string
  challengeId: string
  source: string
  hintsUsed: number
  durationMs: number
  lastSuccessfulRunSource?: string
  projectId?: string
  projectFiles?: ProjectFileEntry[]
}

/**
 * Decide what the authoritative isolate evaluates. Application-project
 * milestones must be judged from submitted files plus authored checks; a
 * bare `source` string is never accepted for them, because a client could
 * otherwise define the check functions itself.
 */
export function resolveEvaluationInput(input: AttemptInput): { source: string; lastSuccessfulRunSource?: string } {
  const owner = getProjectMilestoneByChallenge(input.challengeId)
  const definition = owner ? projectRuntimeDefinition(owner.project) : null
  if (!owner || !definition) {
    if (input.projectFiles) throw { statusCode: 400, message: 'projectFiles are only accepted for multi-file project milestones' }
    return { source: input.source, lastSuccessfulRunSource: input.lastSuccessfulRunSource }
  }
  if (!input.projectFiles) {
    throw { statusCode: 400, message: 'This milestone belongs to a multi-file project: submit projectFiles' }
  }
  if (input.projectId && input.projectId !== owner.project.id) {
    throw { statusCode: 400, message: 'projectId does not own this milestone' }
  }
  try {
    assertLearnerFiles(input.projectFiles)
  } catch (error) {
    throw { statusCode: 400, message: error instanceof Error ? error.message : 'Invalid project files' }
  }
  let source: string
  try {
    source = resolveProjectEvaluationSource(definition, milestoneEvaluatePath(owner.project, owner.milestone), input.projectFiles).source
  } catch (error) {
    source = failedLinkSource(error)
  }
  return { source, lastSuccessfulRunSource: source }
}

/** Learner mistakes (syntax errors, missing imports) are a failed attempt, not a bad request. */
function failedLinkSource(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error)
  return `throw new Error(${JSON.stringify(message)});`
}

/**
 * resolveEvaluationInput, plus the TypeScript step: a TypeScript project's
 * files are type-checked and compiled in Node before they are linked, and
 * the compiler's results go to Judgment with the linked source.
 */
export async function prepareEvaluationInput(input: AttemptInput): Promise<{ source: string; lastSuccessfulRunSource?: string; prepared?: PreparedSource }> {
  const resolved = resolveEvaluationInput(input)
  const owner = getProjectMilestoneByChallenge(input.challengeId)
  const challenge = getChallenge(input.challengeId)
  const definition = owner ? projectRuntimeDefinition(owner.project) : null
  if (!owner || !definition || !input.projectFiles || challenge?.language !== 'typescript') return resolved
  let prepared: PreparedSource
  try {
    prepared = await prepareProjectSource(definition, milestoneEvaluatePath(owner.project, owner.milestone), input.projectFiles, challenge, compileTypeScriptProject)
  } catch (error) {
    prepared = { source: failedLinkSource(error) }
  }
  return { source: prepared.source, lastSuccessfulRunSource: prepared.source, prepared }
}

export type EvidenceKind = 'PRACTICE' | 'TRANSFER' | 'CONCEPT_CHECK'
export type EvidenceResult = 'INDEPENDENT_SUCCESS' | 'HINTED_SUCCESS' | 'FAILED'

export class ProgressService {
  constructor(private readonly evaluator = new AuthoritativeEvaluationService()) {}

  async submitAttempt(userId: string, input: AttemptInput) {
    const challenge = getChallenge(input.challengeId)
    if (!challenge) throw { statusCode: 404, message: 'Challenge not found' }

    const duplicate = await db.attempt.findUnique({
      where: { userId_clientAttemptId: { userId, clientAttemptId: input.clientAttemptId } },
    })
    if (duplicate) return this.existingAttemptResult(userId, duplicate)

    // Client results are deliberately absent from AttemptInput. Only this
    // server-side isolate can decide passed/check counts and unlock rewards.
    // Projects V2: when projectFiles are present, re-link on the server and
    // evaluate that graph — never trust the client-linked source string alone.
    const { source: evaluationSource, lastSuccessfulRunSource, prepared } = await prepareEvaluationInput(input)
    const authoritative = await this.evaluator.check(evaluationSource, challenge, lastSuccessfulRunSource, prepared)
    const checksTotal = challenge.checks.length
    const checksPassed = authoritative.outcomes.filter((outcome) => outcome.passed).length
    const passed = authoritative.complete
    const sourceHash = createHash('sha256').update(evaluationSource).digest('hex')

    const result = await db.$transaction(async (tx: Prisma.TransactionClient) => {
      const attempt = await tx.attempt.create({
        data: {
          userId,
          clientAttemptId: input.clientAttemptId,
          challengeId: input.challengeId,
          sourceHash,
          passed,
          checksTotal,
          checksPassed,
          hintsUsed: input.hintsUsed,
          durationMs: input.durationMs,
        },
      })

      const existing = await tx.progress.findUnique({
        where: { userId_challengeId: { userId, challengeId: input.challengeId } },
      })
      const attemptCount = (existing?.attemptCount ?? 0) + 1
      await tx.progress.upsert({
        where: { userId_challengeId: { userId, challengeId: input.challengeId } },
        create: { userId, challengeId: input.challengeId, attemptCount: 1, hintsUsed: input.hintsUsed },
        update: { attemptCount: { increment: 1 }, hintsUsed: Math.max(existing?.hintsUsed ?? 0, input.hintsUsed) },
      })

      const completionClaim = passed
        ? await tx.progress.updateMany({
            where: { userId, challengeId: input.challengeId, status: 'IN_PROGRESS' },
            data: { status: 'COMPLETED', completedAt: new Date() },
          })
        : { count: 0 }
      const newlyCompleted = completionClaim.count === 1
      const kind = evidenceKindForChallenge(challenge.id, challenge.guidance, challenge.evidence?.role)
      const evidenceResult: EvidenceResult = passed
        ? input.hintsUsed === 0 ? 'INDEPENDENT_SUCCESS' : 'HINTED_SUCCESS'
        : 'FAILED'
      await tx.learningEvidence.create({
        data: {
          userId,
          clientEventId: `attempt:${input.clientAttemptId}`,
          challengeId: challenge.id,
          contentRevision: challenge.revision,
          kind,
          result: evidenceResult,
          hintsUsed: input.hintsUsed,
          attempts: attemptCount,
          occurredAt: attempt.createdAt,
          verified: true,
        },
      })

      if (passed) {
        await autoPublishChallengeSolution(tx, userId, challenge.id, evaluationSource, attempt.createdAt)
        if (input.projectFiles) {
          await autoPublishProjectSolution(tx, userId, challenge.id, input.projectFiles, attempt.createdAt)
        }
      }

      let xpJustAwarded = 0
      // A completed retired copy of this challenge was already rewarded.
      const legacyIds = legacyAliasesFor(challenge.id)
      const rewardedBefore = newlyCompleted && legacyIds.length > 0
        && (await tx.progress.count({ where: { userId, challengeId: { in: legacyIds }, status: 'COMPLETED' } })) > 0
      if (newlyCompleted && !rewardedBefore) {
        const grants = [
          ['CHALLENGE_COMPLETE', challenge.reward.xp] as const,
          ['FIRST_PASS_BONUS', attemptCount === 1 ? (challenge.reward.firstPassBonusXp ?? 0) : 0] as const,
          ['LOW_HINT_BONUS', input.hintsUsed === 0 ? (challenge.reward.lowHintBonusXp ?? 0) : 0] as const,
        ]
        for (const [type, amount] of grants) {
          if (amount <= 0) continue
          await tx.xPEvent.create({ data: { userId, type, amount, challengeId: challenge.id } })
          xpJustAwarded += amount
        }

        const evidenceScore = scoreForEvidence(kind, evidenceResult)
        await recordMasteryEvidenceForSkills(tx, userId, challenge.skills, evidenceScore)
      }

      if (xpJustAwarded > 0) {
        await tx.progress.update({
          where: { userId_challengeId: { userId, challengeId: challenge.id } },
          data: { xpAwarded: { increment: xpJustAwarded } },
        })
      }
      const progress = await tx.progress.findUniqueOrThrow({
        where: { userId_challengeId: { userId, challengeId: challenge.id } },
      })
      return { attempt, progress, newlyCompleted, xpJustAwarded, authoritative, duplicate: false }
    })
    if (result.newlyCompleted) {
      // Outside the transaction: a hot rollup row must never block or fail the learner's submission.
      await recordCompletionActivity(userId, challenge.id, result.attempt.createdAt).catch((error: unknown) => {
        console.error('Community activity rollup failed', error)
      })
    }
    return result
  }

  private async existingAttemptResult(userId: string, attempt: Attempt) {
    const progress = await db.progress.findUniqueOrThrow({
      where: { userId_challengeId: { userId, challengeId: attempt.challengeId } },
    })
    return {
      attempt,
      progress,
      newlyCompleted: false,
      xpJustAwarded: 0,
      authoritative: {
        checksPassed: attempt.checksPassed === attempt.checksTotal,
        complete: attempt.passed,
        runRequired: false,
        outcomes: [],
        execution: null,
      },
      duplicate: true,
    }
  }

  async listProgress(userId: string): Promise<Progress[]> {
    const rows = await db.progress.findMany({ where: { userId } })
    // Retired legacy challenges keep their rows; their completion also counts
    // for the Learn challenge they were aliased to (read-only projection).
    const owned = new Set(rows.map((row: Progress) => row.challengeId))
    const projected: Progress[] = []
    for (const row of rows) {
      const target = LEGACY_CHALLENGE_ALIASES[row.challengeId]
      if (!target || row.status !== 'COMPLETED' || owned.has(target)) continue
      owned.add(target)
      projected.push({ ...row, id: `${row.id}:alias`, challengeId: target, xpAwarded: 0 })
    }
    return [...rows, ...projected]
  }

  async getSummary(userId: string) {
    const [xpEvents, completedChallengeCount, mastery] = await Promise.all([
      db.xPEvent.findMany({ where: { userId }, select: { amount: true } }),
      db.progress.count({ where: { userId, status: 'COMPLETED' } }),
      db.masteryRecord.findMany({ where: { userId } }),
    ])
    const totalXp = xpEvents.reduce((sum: number, event: Pick<XPEvent, 'amount'>) => sum + event.amount, 0)
    return {
      totalXp,
      level: Math.floor(totalXp / XP_PER_LEVEL) + 1,
      completedChallengeCount,
      mastery: mastery.map(({ skillId, masteryScore, evidenceCount }: MasteryRecord) => ({
        skillId,
        masteryScore,
        evidenceCount,
      })),
    }
  }
}

export function evidenceKindForChallenge(id: string, guidance: string, evidenceRole?: string): EvidenceKind {
  if (id.includes('concept-check')) return 'CONCEPT_CHECK'
  if (evidenceRole === 'transfer' || id.includes('transfer') || guidance === 'independent') return 'TRANSFER'
  return 'PRACTICE'
}

export function scoreForEvidence(kind: EvidenceKind, result: EvidenceResult): number {
  if (result === 'FAILED') return 0
  if (kind === 'PRACTICE') return result === 'INDEPENDENT_SUCCESS' ? GUIDED_PRACTICE_CAP : GUIDED_PRACTICE_STEP
  if (kind === 'TRANSFER') return result === 'INDEPENDENT_SUCCESS' ? 0.85 : 0.7
  return result === 'INDEPENDENT_SUCCESS' ? 1 : 0.8
}
