import { afterEach, describe, expect, it } from 'vitest'
import type { Challenge } from '@code-trainer/content-schema'
import { buildProgram, installMinimalDom, type ExecutionResult } from '@code-trainer/language-javascript'
import { nodeTypeScriptCompiler } from '@code-trainer/language-typescript/node'
import { REACT_PARITY_CASES, reactParityChallenge } from '@code-trainer/language-react'
import { nodeReactPrelude } from '@code-trainer/language-react/node'
import { evaluateChecks } from '../evaluate'
import { probesForChecks } from '../probes'
import { evaluationPrelude } from '../run'
import { prepareSource } from '../typescript'

/**
 * Node half of the React parity set (docs/40): compile with the pinned
 * compiler, load the deterministic clock and React on the minimal document,
 * run the probes, and judge. The QuickJS half is
 * apps/server/src/services/react-parity.test.ts and the browser half is
 * apps/web/e2e/react-parity.spec.ts.
 */
const saved = { setTimeout, clearTimeout, setInterval, clearInterval }
afterEach(() => {
  Object.assign(globalThis, saved)
  for (const name of ['React', 'ReactDOM', '__ct_react_modules', '__ct_renders', '__ct_timers']) Reflect.deleteProperty(globalThis, name)
})

async function judge(source: string, challenge: Challenge) {
  const restore = installMinimalDom()
  try {
    const prepared = await prepareSource(source, challenge, nodeTypeScriptCompiler())
    const program = buildProgram(`${await evaluationPrelude(challenge, nodeReactPrelude)}${prepared.source}`, probesForChecks(challenge.checks))
    const raw = (await new Function(program)()) as { logs: string[]; probes: ExecutionResult['probes']; runtimeError?: string }
    const execution: ExecutionResult = { success: raw.runtimeError === undefined, logs: raw.logs, probes: raw.probes, durationMs: 0 }
    return { prepared, execution, outcomes: evaluateChecks(challenge.checks, execution, { typeChecks: prepared.typeChecks }) }
  } finally {
    restore()
  }
}

describe('React parity set in Node', () => {
  for (const parityCase of REACT_PARITY_CASES) {
    it(parityCase.id, async () => {
      const { prepared, execution, outcomes } = await judge(parityCase.source, reactParityChallenge(parityCase) as unknown as Challenge)
      expect(execution.success, execution.error?.message).toBe(true)
      expect(prepared.typeDiagnostics?.map((diagnostic) => diagnostic.code)).toEqual(parityCase.expectedCodes)
      expect(outcomes.map((outcome) => outcome.status)).toEqual(parityCase.expectedStatuses)
      expect(outcomes.map((outcome, index) => (parityCase.expectedDetails[index] === null ? null : outcome.detail))).toEqual(parityCase.expectedDetails)
    })
  }

  it('names the component and its props in each result', async () => {
    const counter = REACT_PARITY_CASES.find((parityCase) => parityCase.id === 'counter')!
    const { outcomes } = await judge(counter.source, reactParityChallenge(counter) as unknown as Challenge)
    expect(outcomes[1]!.operation).toBe('<Counter label="Clicks" step={2} />')
    expect(outcomes[2]!.operation).toBe('<Counter label="Clicks" />')
  })

  it('refuses a React challenge when the host has no React runtime', async () => {
    const challenge = reactParityChallenge(REACT_PARITY_CASES[0]!) as unknown as Challenge
    await expect(evaluationPrelude(challenge)).rejects.toThrow('A React challenge needs the React runtime.')
  })
})

describe('React project in Node', () => {
  it('compiles .tsx files, links React modules and judges with renders checks', async () => {
    const { REACT_PROJECT_PARITY: parity } = await import('@code-trainer/language-react')
    const { nodeTypeScriptProjectCompiler } = await import('@code-trainer/language-typescript/node')
    const { overlayProjectFiles } = await import('@code-trainer/project-runtime')
    const { prepareProjectSource } = await import('../typescript')
    const challenge = parity.challenge as unknown as Challenge
    const outcomesFor = async (files = parity.files) => {
      const prepared = await prepareProjectSource(parity.definition, '/__checks__/app.js', files, challenge, nodeTypeScriptProjectCompiler())
      const restore = installMinimalDom()
      try {
        const program = buildProgram(`${await evaluationPrelude(challenge, nodeReactPrelude)}${prepared.source}`, probesForChecks(challenge.checks))
        const raw = (await new Function(program)()) as { logs: string[]; probes: ExecutionResult['probes']; runtimeError?: string }
        expect(raw.runtimeError).toBeUndefined()
        return evaluateChecks(challenge.checks, { success: true, logs: raw.logs, probes: raw.probes, durationMs: 0 }, { typeChecks: prepared.typeChecks }).map((outcome) => outcome.passed)
      } finally {
        restore()
      }
    }
    expect(await outcomesFor()).toEqual([true, true, true])
    for (const wrong of Object.values(parity.wrong)) {
      expect(await outcomesFor(overlayProjectFiles(parity.files, [{ path: wrong.path, content: wrong.content }]))).toEqual([0, 1, 2].map((index) => index !== wrong.failedCheck))
    }
  })
})
