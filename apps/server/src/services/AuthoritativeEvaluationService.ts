import { getQuickJS } from 'quickjs-emscripten'
import type { Challenge } from '@code-trainer/content-schema'
import { evaluateChecks, isComplete, prepareSource, probesForChecks, usesReact, type ChallengeCheckResult, type CompileTypeScript, type CompileTypeScriptProject, type PreparedSource } from '@code-trainer/evaluators'
import { abortControllerPrelude, buildSyncProgram, deterministicTimersPrelude, minimalDomPrelude, structuredClonePrelude, type ExecutionResult } from '@code-trainer/language-javascript'
import { nodeReactPrelude } from '@code-trainer/language-react/node'
import { parse } from 'acorn'
import { randomBytes } from 'node:crypto'

const SERVER_TIMEOUT_CAP_MS = 2_000
const MEMORY_BYTES = 16 * 1024 * 1024
const STACK_BYTES = 512 * 1024
const OUTPUT_BYTES = 32 * 1024

/** Loads the TypeScript compiler on the first TypeScript check, so JavaScript checks never pay for it. */
const compileTypeScript: CompileTypeScript = async (source, options) => {
  const { nodeTypeScriptCompiler } = await import('@code-trainer/language-typescript/node')
  return nodeTypeScriptCompiler()(source, options)
}

/** The project compiler, loaded the same way: only when a TypeScript project is first checked. */
export const compileTypeScriptProject: CompileTypeScriptProject = async (files, options) => {
  const { nodeTypeScriptProjectCompiler } = await import('@code-trainer/language-typescript/node')
  return nodeTypeScriptProjectCompiler()(files, options)
}

/**
 * Server Execution + Submission authority. A fresh QuickJS WASM isolate runs
 * learner source (plus optional DOM prelude). Judgment is delegated to
 * packages/evaluators — the same module the browser Check path uses.
 * TypeScript is type-checked and compiled in Node first; the compiler reads
 * the source but never runs it, and QuickJS runs only the emitted JavaScript.
 */
export class AuthoritativeEvaluationService {
  /** `prepared` is passed for projects, which are compiled and linked before they reach here. */
  async check(source: string, challenge: Challenge, lastSuccessfulRunSource?: string, preparedSource?: PreparedSource): Promise<ChallengeCheckResult> {
    if (Buffer.byteLength(source, 'utf8') > 100_000) {
      throw { statusCode: 413, message: 'Source exceeds the 100 KB evaluation limit' }
    }
    const prepared = preparedSource ?? (await prepareSource(source, challenge, compileTypeScript))
    const runnable = prepared.source
    try {
      // Parse as a Script before wrapping. This rejects top-level return and
      // other constructs that would be legal only because of our function.
      parse(runnable, { ecmaVersion: 'latest', sourceType: 'script' })
    } catch (error) {
      // For TypeScript, the compiler's first error explains the problem better than the parser's.
      const firstTypeError = prepared.typeDiagnostics?.[0]
      const message = firstTypeError ? firstTypeError.learnerMessage : error instanceof Error ? error.message : 'Invalid JavaScript'
      return { ...this.resultForFailure(message, false, 0), ...(prepared.typeDiagnostics ? { typeDiagnostics: prepared.typeDiagnostics } : {}) }
    }

    const QuickJS = await getQuickJS()
    const runtime = QuickJS.newRuntime()
    runtime.setMemoryLimit(MEMORY_BYTES)
    runtime.setMaxStackSize(STACK_BYTES)
    const timeoutMs = Math.min(SERVER_TIMEOUT_CAP_MS, challenge.runtime.timeoutMs)
    const outputBytes = Math.min(OUTPUT_BYTES, challenge.runtime.maxOutputBytes)
    const deadline = Date.now() + timeoutMs
    runtime.setInterruptHandler(() => Date.now() >= deadline)
    const context = runtime.newContext()

    try {
      // Platform APIs QuickJS lacks. The abort prelude runs after the minimal
      // DOM so the DOM's Event stays global (docs/35, MR 2).
      const platform = challenge.runtime?.environment === 'dom'
        ? `${structuredClonePrelude()}${minimalDomPrelude()}${abortControllerPrelude()}`
        : `${structuredClonePrelude()}${abortControllerPrelude()}`
      // React (docs/40) loads after the document and, below, after the
      // deterministic clock. It comes from the runtime, so it does not count
      // toward the source limit.
      const react = usesReact(challenge) ? `${nodeReactPrelude()}\n` : ''
      const domSource = `${platform}${react}${runnable}`
      const learnerSource = challenge.runtime?.capabilities?.timers ? `${deterministicTimersPrelude()}${domSource}` : domSource
      const program = buildSyncProgram(learnerSource, probesForChecks(challenge.checks), {
        maxOutputBytes: outputBytes,
        localPrefix: `__ct_${randomBytes(16).toString('hex')}_`,
      })
      const evaluated = context.evalCode(`(function () { ${program}\n})()`)
      if (evaluated.error) {
        const error = context.dump(evaluated.error) as { message?: string }
        evaluated.error.dispose()
        const timedOut = Date.now() >= deadline
        return this.resultForFailure(timedOut ? 'Execution timed out' : String(error?.message ?? error), timedOut, timeoutMs)
      }

      // Drain the microtask queue so Promise-valued probes (virtual API fetches,
      // async functions) settle. The interrupt handler still enforces the deadline.
      const drained = runtime.executePendingJobs(-1)
      if (drained.error) {
        const error = context.dump(drained.error) as { message?: string }
        drained.error.dispose()
        const timedOut = Date.now() >= deadline
        evaluated.value.dispose()
        return this.resultForFailure(timedOut ? 'Execution timed out' : String(error?.message ?? error), timedOut, timeoutMs)
      }
      // An interrupted promise job may reject rather than escape the queue.
      // The single attempt deadline still applies to the entire probe driver.
      if (Date.now() >= deadline) {
        evaluated.value.dispose()
        return this.resultForFailure('Execution timed out', true, timeoutMs)
      }
      const dumped = context.dump(evaluated.value) as {
        logs?: string[]
        probes?: ExecutionResult['probes']
        outputTruncated?: boolean
        runtimeError?: string
        probesPending?: boolean
      }
      evaluated.value.dispose()
      if (dumped.probesPending) {
        return this.resultForFailure('Probe promise did not settle; remaining checks were not run', false, Math.max(0, timeoutMs - (deadline - Date.now())))
      }
      const execution: ExecutionResult = {
        success: dumped.runtimeError === undefined,
        logs: dumped.logs ?? [],
        probes: dumped.probes ?? {},
        durationMs: Math.min(timeoutMs, Math.max(0, timeoutMs - (deadline - Date.now()))),
        outputTruncated: dumped.outputTruncated ?? false,
        ...(dumped.runtimeError ? { error: { message: dumped.runtimeError, raw: dumped.runtimeError } } : {}),
      }
      const outcomes = execution.success ? evaluateChecks(challenge.checks, execution, { typeChecks: prepared.typeChecks }) : []
      const checksPassed = isComplete(outcomes)
      const runRequired = challenge.requiresRun && lastSuccessfulRunSource !== source
      return {
        execution,
        outcomes,
        checksPassed,
        complete: checksPassed && !runRequired,
        runRequired,
        ...(prepared.typeDiagnostics ? { typeDiagnostics: prepared.typeDiagnostics } : {}),
      }
    } finally {
      context.dispose()
      runtime.dispose()
    }
  }

  private resultForFailure(message: string, timedOut: boolean, timeoutMs: number): ChallengeCheckResult {
    return {
      execution: {
        success: false,
        error: { message, raw: message },
        logs: [],
        probes: {},
        durationMs: timeoutMs,
        ...(timedOut ? { timedOut: true } : {}),
      } satisfies ExecutionResult,
      outcomes: [],
      checksPassed: false,
      complete: false,
      runRequired: false,
    }
  }
}
