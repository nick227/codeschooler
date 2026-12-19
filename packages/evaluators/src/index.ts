export { probesForChecks, checkCallExpression } from './probes'
export {
  describeCheckOperation,
  describeCheckTitle,
  evaluateChecks,
  isComplete,
  typeCheckKey,
} from './evaluate'
export {
  prepareFixture,
  prepareProjectFiles,
  prepareProjectSource,
  prepareSource,
  type CompileTypeScript,
  type CompileTypeScriptProject,
  type PreparedProjectFiles,
  type PreparedSource,
} from './typescript'
export type {
  CheckFailureReason,
  CheckOutcome,
  CheckOutcomeError,
  CheckStatus,
  JudgmentContext,
} from './evaluate'
export { checkChallenge, checkProject, runChallenge, runProgram } from './run'
export type { ChallengeCheckResult, ChallengeRunResult, CheckContext } from './run'
export { matchQuestionAnswer, correctAnswerLabels, expectedSelection, answerFeedback, keyPointCoverage } from './questions'
export { matchFactualAnswer, normalizeFactual, type FactualJudgment, type FactualOutcome } from './factual'
export type { KeyPointLike } from './questions'
