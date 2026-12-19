// Browser acceptance companion: execute the exact submitted final file tree in QuickJS.
import { cumulativeSolutionFiles, getProject } from '@code-trainer/learning-engine'
import { prepareEvaluationInput } from '../apps/server/src/services/ProgressService'
import { AuthoritativeEvaluationService } from '../apps/server/src/services/AuthoritativeEvaluationService'

async function main() {
  const project = getProject(process.argv[2]!)
  if (!project?.application) throw new Error('Application project required')
  const milestone = project.milestones.at(-1)!
  // The path ProgressService takes, so TypeScript projects are compiled before linking.
  const input = await prepareEvaluationInput({
    clientAttemptId: 'browser-parity', challengeId: milestone.challenge.id,
    source: '', projectId: project.id, projectFiles: cumulativeSolutionFiles(project, project.milestones.length - 1), hintsUsed: 0, durationMs: 1,
  })
  const result = await new AuthoritativeEvaluationService().check(input.source, milestone.challenge, input.lastSuccessfulRunSource, input.prepared)
  process.stdout.write(JSON.stringify({ complete: result.complete, checks: result.outcomes.map(({ label, passed }) => ({ label, passed })) }))
}
void main().catch((error: unknown) => { console.error(error); process.exitCode = 1 })
