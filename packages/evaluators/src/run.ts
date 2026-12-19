import { deterministicTimersPrelude, execute, executeDom, type ExecutionOptions, type ExecutionResult } from '@code-trainer/language-javascript'
import type { Challenge } from '@code-trainer/content-schema'
import type { ProjectFileEntry, ProjectRuntimeDefinition } from '@code-trainer/project-runtime'
import { probesForChecks } from './probes'
import { evaluateChecks, isComplete, type CheckOutcome } from './evaluate'
import { prepareProjectSource, prepareSource, usesReact, type CompileTypeScript, type CompileTypeScriptProject, type PreparedSource } from './typescript'
import type { TypeDiagnostic } from '@code-trainer/language-typescript'

export interface CheckContext {
  /** Exact source from the most recent successful explicit Run action. */
  lastSuccessfulRunSource?: string
  executionOptions?: ExecutionOptions
  /** Required for TypeScript challenges. */
  compileTypeScript?: CompileTypeScript
  /** Required for TypeScript projects. */
  compileTypeScriptProject?: CompileTypeScriptProject
  /** Source already prepared, for example a linked project: skips prepareSource. */
  prepared?: PreparedSource
  /** Required for React challenges: the script that loads React (docs/40). */
  loadReactPrelude?: () => string | Promise<string>
}

/**
 * What runs before the learner's code in evaluation: the deterministic clock
 * when timers are granted, then React when the challenge uses it. React must
 * load after the clock, because its scheduler keeps the setTimeout it finds.
 */
export async function evaluationPrelude(challenge: Partial<Pick<Challenge, 'runtime'>>, loadReactPrelude?: () => string | Promise<string>): Promise<string> {
  const timers = challenge.runtime?.capabilities?.timers ? deterministicTimersPrelude() : ''
  if (!usesReact(challenge)) return timers
  if (!loadReactPrelude) throw new Error('A React challenge needs the React runtime.')
  return `${timers}${await loadReactPrelude()}\n`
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
  const prepared = context.prepared ?? (await prepareSource(source, challenge, context.compileTypeScript))
  const runnableSource = `${await evaluationPrelude(challenge, context.loadReactPrelude)}${prepared.source}`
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
  const prepared = await prepareProjectSource(definition, evaluatePath, files, challenge, context.compileTypeScriptProject)
  return checkChallenge(prepared.source, challenge, { ...context, prepared })
}

/** @deprecated Use checkChallenge for grading or runProgram for experimentation. */
export const runChallenge = checkChallenge
export type ChallengeRunResult = ChallengeCheckResult
