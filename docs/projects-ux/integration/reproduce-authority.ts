/** Read-only reproduction: no database writes, provider calls, or source changes. */
import assert from 'node:assert/strict'
import { cumulativeSolutionFiles, getProject } from '../../../packages/learning-engine/src/index'
import { resolveEvaluationInput } from '../../../apps/server/src/services/ProgressService'
import { AuthoritativeEvaluationService } from '../../../apps/server/src/services/AuthoritativeEvaluationService'

async function main() {
  let failures = 0
  for (const id of ['js-project-auth-app', 'js-project-crud-app']) {
    const project = getProject(id)!
    const milestone = project.milestones.at(-1)!
    const input = resolveEvaluationInput({
      clientAttemptId: 'read-only-reproduction',
      challengeId: milestone.challenge.id,
      source: 'throw new Error("standalone source must not be evaluated")',
      projectId: id,
      projectFiles: cumulativeSolutionFiles(project, project.milestones.length - 1),
      hintsUsed: 0,
      durationMs: 1,
    })
    const result = await new AuthoritativeEvaluationService().check(input.source, milestone.challenge)
    const failed = result.outcomes.filter((outcome) => !outcome.passed).map((outcome) => outcome.label)
    console.log(JSON.stringify({ project: id, complete: result.complete, passed: result.outcomes.length - failed.length, total: result.outcomes.length, failed }))
    if (!result.complete) failures++
  }
  assert.equal(failures, 0, 'Complete submitted-file final milestones must pass unchanged; baseline issue #9 fails both')
}

void main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
})
