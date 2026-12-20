import type { Challenge } from '@code-trainer/content-schema'
import { TYPESCRIPT_PARITY_CASES, TYPESCRIPT_PROJECT_PARITY, typeScriptParityChallenge } from '@code-trainer/language-typescript'
import { prepareProjectSource } from '@code-trainer/evaluators'
import { overlayProjectFiles } from '@code-trainer/project-runtime'
import { describe, expect, it } from 'vitest'
import { AuthoritativeEvaluationService, compileTypeScriptProject } from './AuthoritativeEvaluationService'

/**
 * QuickJS half of the TypeScript parity suite (docs/39). The server compiles
 * with the same pinned compiler as the browser, then runs only the emitted
 * JavaScript in QuickJS. The Node half is packages/evaluators typescript.test.ts;
 * the browser half is apps/web/e2e/typescript-parity.spec.ts.
 */
describe('TypeScript parity corpus in the QuickJS authority', () => {
  const authority = new AuthoritativeEvaluationService()

  for (const parityCase of TYPESCRIPT_PARITY_CASES) {
    it(parityCase.id, async () => {
      const result = await authority.check(parityCase.source, typeScriptParityChallenge(parityCase) as unknown as Challenge)
      expect(result.execution.success, result.execution.error?.message).toBe(true)
      expect(result.typeDiagnostics?.map((diagnostic) => diagnostic.code)).toEqual(parityCase.expectedCodes)
      expect(result.outcomes.map((outcome) => outcome.status)).toEqual(parityCase.expectedStatuses)
    })
  }

  it('never runs the type tests', async () => {
    const parityCase = TYPESCRIPT_PARITY_CASES.find((entry) => entry.id === 'type-tests-reject-misuse')!
    const challenge = typeScriptParityChallenge(parityCase) as unknown as Challenge
    const withLoggingTests = { ...challenge, checks: [{ type: 'typeCheck', typeTests: 'console.log("type tests ran")' }, { type: 'outputEquals', value: '' }] } as unknown as Challenge
    const result = await authority.check(parityCase.source, withLoggingTests)
    expect(result.execution.logs).toEqual([])
    expect(result.outcomes.map((outcome) => outcome.status)).toEqual(['passed', 'passed'])
  })

  it('rejects import and export with a learner message instead of running', async () => {
    const challenge = typeScriptParityChallenge(TYPESCRIPT_PARITY_CASES[1]!) as unknown as Challenge
    const result = await authority.check('export function label(count: number): string { return `${count} items` }', challenge)
    expect(result.typeDiagnostics?.[0]?.learnerMessage).toContain('cannot use import or export')
    expect(result.complete).toBe(false)
  })

  it('leaves JavaScript challenges uncompiled', async () => {
    const challenge = { ...typeScriptParityChallenge(TYPESCRIPT_PARITY_CASES[1]!), language: 'javascript', checks: [{ type: 'functionReturns', name: 'label', args: [3], value: '3 items' }] } as unknown as Challenge
    const result = await authority.check("function label(count) { return count + ' items' }", challenge)
    expect(result.typeDiagnostics).toBeUndefined()
    expect(result.complete).toBe(true)
  })
})

describe('TypeScript project in the QuickJS authority', () => {
  const authority = new AuthoritativeEvaluationService()
  const challenge = TYPESCRIPT_PROJECT_PARITY.challenge as unknown as Challenge
  const check = async (files = TYPESCRIPT_PROJECT_PARITY.files) => {
    const prepared = await prepareProjectSource(TYPESCRIPT_PROJECT_PARITY.definition, '/__checks__/app.js', files, challenge, compileTypeScriptProject)
    return authority.check(prepared.source, challenge, undefined, prepared)
  }

  it('compiles, links and passes every check', async () => {
    const result = await check()
    expect(result.execution.success, result.execution.error?.message).toBe(true)
    expect(result.outcomes.map((outcome) => outcome.passed)).toEqual([true, true, true])
  })

  for (const [name, wrong] of Object.entries(TYPESCRIPT_PROJECT_PARITY.wrong)) {
    it(`fails only the check aimed at the mistake: ${name}`, async () => {
      const result = await check(overlayProjectFiles(TYPESCRIPT_PROJECT_PARITY.files, [{ path: wrong.path, content: wrong.content }]))
      expect(result.outcomes.map((outcome) => outcome.passed)).toEqual([0, 1, 2].map((index) => index !== wrong.failedCheck))
    })
  }
})
