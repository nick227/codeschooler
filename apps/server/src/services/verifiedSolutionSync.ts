import { createHash } from 'node:crypto'
import { db } from '@code-trainer/db'
import { getChallenge, getProject, getProjectMilestoneByChallenge } from '@code-trainer/learning-engine'
import type { ProjectSnapshot } from '@code-trainer/project-runtime'
import { autoPublishChallengeSolution, autoPublishProjectSolution } from './CommunityService'
import { prepareEvaluationInput } from './ProgressService'
import { validateSnapshot } from './ProjectDraftService'

/** Recover only retained drafts whose exact source matches a passed server attempt.
 * Never synthesize source from completion counts, and never republish an unpublished entry. */
export async function syncVerifiedSolutionsForUser(userId: string) {
  const existing = await db.communityEntry.findMany({ where: { authorId: userId }, select: { curriculumId: true } })
  const present = new Set(existing.map((entry) => entry.curriculumId))
  const drafts = await db.draft.findMany({ where: { userId } })
  for (const draft of drafts) {
    if (present.has(draft.challengeId) || !getChallenge(draft.challengeId) || getProjectMilestoneByChallenge(draft.challengeId)) continue
    const sourceHash = createHash('sha256').update(draft.source).digest('hex')
    const attempt = await db.attempt.findFirst({ where: { userId, challengeId: draft.challengeId, sourceHash, passed: true }, orderBy: { createdAt: 'desc' } })
    if (attempt) await db.$transaction((tx) => autoPublishChallengeSolution(tx, userId, draft.challengeId, draft.source, attempt.createdAt))
  }
  const projects = await db.projectDraft.findMany({ where: { userId } })
  for (const draft of projects) {
    if (present.has(draft.projectId)) continue
    const project = getProject(draft.projectId)
    const last = project?.milestones.at(-1)
    if (!project?.application || !last) continue
    const snapshot = draft.snapshot as unknown as ProjectSnapshot
    // Legacy or invalid snapshots cannot safely be restored as verified solutions.
    let source: string
    try {
      validateSnapshot(project.id, snapshot)
      source = (await prepareEvaluationInput({ clientAttemptId: 'profile-recovery', challengeId: last.challenge.id, projectId: project.id, projectFiles: snapshot.files, source: '', hintsUsed: 0, durationMs: 0 })).source
    } catch { continue }
    const sourceHash = createHash('sha256').update(source).digest('hex')
    const attempt = await db.attempt.findFirst({ where: { userId, challengeId: last.challenge.id, sourceHash, passed: true }, orderBy: { createdAt: 'desc' } })
    if (attempt) await db.$transaction((tx) => autoPublishProjectSolution(tx, userId, last.challenge.id, snapshot.files, attempt.createdAt))
  }
}

export async function syncLegacyVerifiedSolutions() {
  let cursor: string | undefined
  for (;;) {
    const users = await db.user.findMany({ where: { isPublic: true, suspendedAt: null, username: { not: null } }, select: { id: true }, orderBy: { id: 'asc' }, take: 50, ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}) })
    for (const user of users) await syncVerifiedSolutionsForUser(user.id)
    if (users.length < 50) break
    cursor = users.at(-1)!.id
  }
}
