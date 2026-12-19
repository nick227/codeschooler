import type { Challenge } from '@code-trainer/content-schema'
import { REACT_PARITY_CASES, REACT_PROJECT_PARITY, reactParityChallenge } from '@code-trainer/language-react'
import { prepareProjectSource } from '@code-trainer/evaluators'
import { overlayProjectFiles } from '@code-trainer/project-runtime'
import { beforeAll, describe, expect, it } from 'vitest'
import { AuthoritativeEvaluationService, compileTypeScriptProject } from './AuthoritativeEvaluationService'

/**
 * QuickJS half of the React parity set (docs/40). React loads inside the
 * isolate after the minimal document and the deterministic clock. The Node
 * half is packages/evaluators react.test.ts; the browser half is
 * apps/web/e2e/react-parity.spec.ts.
 */
describe('React parity set in the QuickJS authority', () => {
  const authority = new AuthoritativeEvaluationService()

  // The first check loads the TypeScript compiler, React's types and the React
  // build. Do that once here, so each case below measures only the check.
  beforeAll(async () => {
    await authority.check(REACT_PARITY_CASES[0]!.source, reactParityChallenge(REACT_PARITY_CASES[0]!) as unknown as Challenge)
  }, 60_000)

  for (const parityCase of REACT_PARITY_CASES) {
    it(parityCase.id, async () => {
      const result = await authority.check(parityCase.source, reactParityChallenge(parityCase) as unknown as Challenge)
      expect(result.execution.success, result.execution.error?.message).toBe(true)
      expect(result.typeDiagnostics?.map((diagnostic) => diagnostic.code)).toEqual(parityCase.expectedCodes)
      expect(result.outcomes.map((outcome) => outcome.status)).toEqual(parityCase.expectedStatuses)
      expect(result.outcomes.map((outcome, index) => (parityCase.expectedDetails[index] === null ? null : outcome.detail))).toEqual(parityCase.expectedDetails)
    })
  }

  it('keeps a React check well inside the time limit', async () => {
    const parityCase = REACT_PARITY_CASES.find((entry) => entry.id === 'counter')!
    const challenge = reactParityChallenge(parityCase) as unknown as Challenge
    await authority.check(parityCase.source, challenge)
    const started = Date.now()
    const result = await authority.check(parityCase.source, challenge)
    expect(result.complete).toBe(true)
    // Compiling, loading React (142 KB, outside the 100 KB source limit) and three checks; the cap is 2 seconds.
    expect(Date.now() - started).toBeLessThan(1500)
  })
})

describe('React project in the QuickJS authority', () => {
  const authority = new AuthoritativeEvaluationService()
  const challenge = REACT_PROJECT_PARITY.challenge as unknown as Challenge
  const check = async (files = REACT_PROJECT_PARITY.files) => {
    const prepared = await prepareProjectSource(REACT_PROJECT_PARITY.definition, '/__checks__/app.js', files, challenge, compileTypeScriptProject)
    return authority.check(prepared.source, challenge, undefined, prepared)
  }

  it('compiles, links React modules and passes every check', async () => {
    const result = await check()
    expect(result.execution.success, result.execution.error?.message).toBe(true)
    expect(result.outcomes.map((outcome) => outcome.passed)).toEqual([true, true, true])
  })

  for (const [name, wrong] of Object.entries(REACT_PROJECT_PARITY.wrong)) {
    it(`fails only the check aimed at the mistake: ${name}`, async () => {
      const result = await check(overlayProjectFiles(REACT_PROJECT_PARITY.files, [{ path: wrong.path, content: wrong.content }]))
      expect(result.outcomes.map((outcome) => outcome.passed)).toEqual([0, 1, 2].map((index) => index !== wrong.failedCheck))
    })
  }
})
