import { deterministicTimersPrelude, execute, executeDom, type ExecutionOptions, type ExecutionResult } from '@code-trainer/language-javascript'
import type { Challenge } from '@code-trainer/content-schema'
import {
  resolveProjectEvaluationSource,
  type ProjectFileEntry,
  type ProjectRuntimeDefinition,
} from '@code-trainer/project-runtime'
import { probesForChecks } from './probes'
import { evaluateChecks, isComplete, type CheckOutcome } from './evaluate'
import { prepareSource, type CompileTypeScript } from './typescript'
import type { TypeDiagnostic } from '@code-trainer/language-typescript'

export interface CheckContext {
  /** Exact source from the most recent successful explicit Run action. */
  lastSuccessfulRunSource?: string
  executionOptions?: ExecutionOptions
  /** Required for TypeScript challenges. */
  compileTypeScript?: CompileTypeScript
}

export interface ChallengeCheckResult {
  execution: ExecutionResult
  outcomes: CheckOutcome[]
  checksPassed: boolean
  complete: boolean
  runRequired: boolean
  /** TypeScript only: compiler errors in the learner's code. */
  typeDiagnostics?: TypeDiagnostic[]
}

/** Ungraded experimentation. This never evaluates checks or reports completion. */
export function runProgram(source: string, options: ExecutionOptions = {}): Promise<ExecutionResult> {
  return execute(source, [], options)
}

/**
 * Explicit readiness evaluation. Completion is withheld when authored content
 * requires a successful Run of the exact current source.
 */
export async function checkChallenge(
  source: string,
  challenge: Challenge,
  context: CheckContext = {},
): Promise<ChallengeCheckResult> {
  const probes = probesForChecks(challenge.checks)
  const executionOptions = context.executionOptions
  const prepared = await prepareSource(source, challenge, context.compileTypeScript)
  const runnableSource = challenge.runtime?.capabilities?.timers
    ? `${deterministicTimersPrelude()}${prepared.source}`
    : prepared.source
  const execution =
    challenge.runtime?.environment === 'dom'
      ? await executeDom(runnableSource, { ...executionOptions, probes })
      : await execute(runnableSource, probes, executionOptions)
  const outcomes = execution.success ? evaluateChecks(challenge.checks, execution, { typeChecks: prepared.typeChecks }) : []
  const checksPassed = isComplete(outcomes)
  const requiresRun = (challenge as Challenge & { requiresRun?: boolean }).requiresRun === true
  const runRequired = requiresRun && context.lastSuccessfulRunSource !== source

  return {
    execution,
    outcomes,
    checksPassed,
    complete: checksPassed && !runRequired,
    runRequired,
    ...(prepared.typeDiagnostics ? { typeDiagnostics: prepared.typeDiagnostics } : {}),
  }
}

/** Projects V2: link the submitted file tree, then reuse single-buffer Judgment. */
export async function checkProject(
  definition: ProjectRuntimeDefinition,
  evaluatePath: string,
  files: ProjectFileEntry[],
  challenge: Challenge,
  context: CheckContext = {},
): Promise<ChallengeCheckResult> {
  const linked = resolveProjectEvaluationSource(definition, evaluatePath, files)
  return checkChallenge(linked.source, challenge, context)
}

/** @deprecated Use checkChallenge for grading or runProgram for experimentation. */
export const runChallenge = checkChallenge
export type ChallengeRunResult = ChallengeCheckResult
