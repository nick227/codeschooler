/**
 * Worker Execution wrap — shared policy lives in sandboxWrap.ts.
 * Probe expressions are evaluator-generated from authored checks, never learner input.
 */
export type { SandboxWrapOptions as ProgramOptions } from './sandboxWrap'
export { buildProgram } from './sandboxWrap'
