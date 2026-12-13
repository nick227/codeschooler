import { describe, expect, it } from 'vitest'
import { getChallenge, listInterviewProblems, listProjectCumulativeFixtures, listProjects, listSectionsForTrack } from '@code-trainer/learning-engine'
import { buildProgram, installMinimalDom, type ExecutionResult } from '@code-trainer/language-javascript'
import { evaluateChecks, isComplete } from '../evaluate'
import { probesForChecks } from '../probes'
import type { Challenge } from '@code-trainer/content-schema'

async function evaluate(source: string, challenge: Challenge) {
  const restore = challenge.runtime.environment === 'dom' ? installMinimalDom() : undefined
  try {
    const program = buildProgram(source, probesForChecks(challenge.checks))
    const run = new Function(program) as () => Promise<{
      logs: string[]
      probes: ExecutionResult['probes']
      outputTruncated: boolean
      runtimeError?: string
    }>
    const raw = await run()
    const execution: ExecutionResult = {
      success: raw.runtimeError === undefined,
      logs: raw.logs,
      probes: raw.probes,
      durationMs: 0,
      outputTruncated: raw.outputTruncated,
      ...(raw.runtimeError ? { error: { message: raw.runtimeError, raw: raw.runtimeError } } : {}),
    }
    return execution.success && isComplete(evaluateChecks(challenge.checks, execution))
  } finally {
    restore?.()
  }
}

describe('authored curriculum solution fixtures', () => {
  const challenges = [
    ...listSectionsForTrack('javascript-fundamentals').flatMap((section) =>
      section.lessons.flatMap((lesson) => lesson.challenges)),
    ...listProjects().flatMap((project) => project.milestones.map((milestone) => milestone.challenge)),
    ...listInterviewProblems().map((problem) => problem.challenge),
  ]

  for (const challenge of challenges) {
      it(`${challenge.id} accepts its reference and alternate solutions`, async () => {
        expect(await evaluate(challenge.authoring.referenceSolution, challenge)).toBe(true)
        for (const fixture of challenge.authoring.acceptedSolutions) {
          expect(await evaluate(fixture.source, challenge), fixture.name).toBe(true)
        }
      })

      it(`${challenge.id} rejects known incorrect solutions`, async () => {
        for (const fixture of challenge.authoring.rejectedSolutions) {
          expect(await evaluate(fixture.source, challenge), fixture.name).toBe(false)
        }
      })
  }
})

describe('application project cumulative milestones', () => {
  for (const project of listProjects()) {
    for (const fixture of listProjectCumulativeFixtures(project)) {
      it(`${project.id}: ${fixture.name}`, async () => {
        expect(await evaluate(fixture.source, getChallenge(fixture.challengeId)!)).toBe(true)
      })
    }
  }
})
