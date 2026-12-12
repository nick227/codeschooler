import { describe, expect, it } from 'vitest'
import { AuthoritativeEvaluationService } from './AuthoritativeEvaluationService'
import { listInterviewProblems, listProjects, listSectionsForTrack } from '@code-trainer/learning-engine'
describe('authoritative server-side evaluation for authored fixtures', () => {
  const challenges = [
    ...listSectionsForTrack('javascript-fundamentals').flatMap((s) => s.lessons.flatMap((l) => l.challenges)),
    ...listProjects().flatMap((p) => p.milestones.map((m) => m.challenge)),
    ...listInterviewProblems().map((p) => p.challenge),
  ]

  for (const ch of challenges) {
    const sourceSample = String(ch.authoring.referenceSolution || '')
    const containsAsync = /\bPromise\b|\.then\(|\basync\b|\bawait\b|setTimeout\(|setInterval\(/.test(sourceSample)
    // DOM challenges run inside QuickJS with an in-isolate document prelude.
    // Timer/async challenges still need a different server runtime.
    const supportsServer =
      (ch.runtime.environment === 'worker' || ch.runtime.environment === 'dom') &&
      !ch.runtime.capabilities.timers &&
      !containsAsync
    const testFn = supportsServer ? it : it.skip
    testFn(`${ch.id} passes authoritative evaluation fixtures`, async () => {
      // supply lastSuccessfulRunSource when challenge requiresRun so server marks complete
      const service = new AuthoritativeEvaluationService()
      const source = ch.authoring.referenceSolution
      const ref = await service.check(source, ch, ch.requiresRun ? source : undefined)
      if (!ref.complete) {
        // early fail with diagnostics
        expect(ref.complete, `${ch.id} reference failed`).toBe(true)
      }
      for (const fixture of ch.authoring.acceptedSolutions) {
        const r = await service.check(fixture.source, ch, ch.requiresRun ? fixture.source : undefined)
        expect(r.complete, `${ch.id} accepted ${fixture.name} failed`).toBe(true)
      }
      for (const fixture of ch.authoring.rejectedSolutions) {
        const r = await service.check(fixture.source, ch, ch.requiresRun ? fixture.source : undefined)
        expect(r.complete, `${ch.id} rejected ${fixture.name} unexpectedly passed`).toBe(false)
      }
    })
  }
})
