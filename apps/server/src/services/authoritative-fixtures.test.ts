import { describe, expect, it } from 'vitest'
import { prepareFixture } from '@code-trainer/evaluators'
import type { Challenge, ProjectFile } from '@code-trainer/content-schema'
import { AuthoritativeEvaluationService, compileTypeScriptProject } from './AuthoritativeEvaluationService'
import { getChallenge, listInterviewProblems, listProjectCumulativeFixtures, listProjects, listSectionsForTrack } from '@code-trainer/learning-engine'
/** TypeScript project fixtures are type-checked from their files, as ProgressService does for a submission. */
const preparedFor = (source: string, challenge: Challenge, projectFiles?: ProjectFile[]) =>
  projectFiles && challenge.language === 'typescript' ? prepareFixture(source, challenge, projectFiles, { compileProject: compileTypeScriptProject }) : Promise.resolve(undefined)

describe('authoritative server-side evaluation for authored fixtures', () => {
  const challenges = [
    ...listSectionsForTrack('javascript-fundamentals').flatMap((s) => s.lessons.flatMap((l) => l.challenges)),
    ...listProjects().flatMap((p) => p.milestones.map((m) => m.challenge)),
    ...listInterviewProblems().map((p) => p.challenge),
  ]

  for (const ch of challenges) {
    // DOM challenges run inside QuickJS with an in-isolate document prelude.
    // Promise/async probes settle when the isolate drains pending jobs, and
    // timer challenges get the deterministic timers prelude, as in production.
    const supportsServer = ch.runtime.environment === 'worker' || ch.runtime.environment === 'dom'
    const testFn = supportsServer ? it : it.skip
    testFn(`${ch.id} passes authoritative evaluation fixtures`, async () => {
      // supply lastSuccessfulRunSource when challenge requiresRun so server marks complete
      const service = new AuthoritativeEvaluationService()
      const source = ch.authoring.referenceSolution
      const ref = await service.check(source, ch, ch.requiresRun ? source : undefined, await preparedFor(source, ch, ch.authoring.referenceProjectFiles))
      if (!ref.complete) {
        // early fail with diagnostics
        expect(ref.complete, `${ch.id} reference failed`).toBe(true)
      }
      for (const fixture of ch.authoring.acceptedSolutions) {
        const r = await service.check(fixture.source, ch, ch.requiresRun ? fixture.source : undefined, await preparedFor(fixture.source, ch, fixture.projectFiles))
        expect(r.complete, `${ch.id} accepted ${fixture.name} failed`).toBe(true)
      }
      for (const fixture of ch.authoring.rejectedSolutions) {
        const r = await service.check(fixture.source, ch, ch.requiresRun ? fixture.source : undefined, await preparedFor(fixture.source, ch, fixture.projectFiles))
        expect(r.complete, `${ch.id} rejected ${fixture.name} unexpectedly passed`).toBe(false)
      }
    })
  }
})

describe('authoritative cumulative milestones for application projects', () => {
  const service = new AuthoritativeEvaluationService()
  for (const project of listProjects()) {
    for (const fixture of listProjectCumulativeFixtures(project)) {
      it(`${project.id}: ${fixture.name}`, async () => {
        const challenge = getChallenge(fixture.challengeId)!
        const result = await service.check(fixture.source, challenge, undefined, await preparedFor(fixture.source, challenge, fixture.projectFiles))
        expect(result.complete, JSON.stringify(result.outcomes.filter((outcome) => !outcome.passed).map((outcome) => outcome.label))).toBe(true)
      })
    }
  }
})
