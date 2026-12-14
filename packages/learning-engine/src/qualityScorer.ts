import type { InterviewProblem } from '@code-trainer/content-schema'
import { findingsForInterviewCandidate, type PedagogicalFinding } from './pedagogicalFindings'

export interface QualityIssue {
  code:
    | 'duplicate_similarity'
    | 'hint_quality'
    | 'fixture_strength'
    | 'progression_mismatch'
    | 'missing_references'
    | 'missing_examples'
    | 'duplicate_examples_in_instruction'
    | 'teaching_hint_shape'
  severity: 'error' | 'warning'
  detail: string
}

export interface QualityScoreResult {
  score: number // 0 to 100
  passed: boolean
  needsHumanReview: boolean
  issues: QualityIssue[]
  reviewFlags: string[]
}

const SCORE_CODES = new Set([
  'duplicate_similarity',
  'hint_quality',
  'fixture_strength',
  'progression_mismatch',
  'missing_references',
  'missing_examples',
  'duplicate_examples_in_instruction',
  'teaching_hint_shape',
])

function scoreDelta(finding: PedagogicalFinding): number {
  if (finding.code === 'duplicate_similarity' && finding.severity === 'error') return 40
  if (finding.code === 'duplicate_similarity') return 15
  if (finding.code === 'hint_quality' && finding.severity === 'error') return 20
  if (finding.code === 'hint_quality') return 10
  if (finding.code === 'fixture_strength') return 20
  if (finding.code === 'progression_mismatch' && finding.severity === 'error') return 30
  if (finding.code === 'progression_mismatch') return 15
  if (finding.severity === 'error') return 20
  if (finding.severity === 'warning') return 10
  return 0
}

function toIssue(finding: PedagogicalFinding): QualityIssue | undefined {
  if (finding.severity === 'finding') return undefined
  if (!SCORE_CODES.has(finding.code)) return undefined
  return {
    code: finding.code as QualityIssue['code'],
    severity: finding.severity,
    detail: finding.detail ?? `${finding.requirement} → ${finding.action}`,
  }
}

/**
 * Batch ingestion scoring — derives score/pass from shared pedagogical findings.
 */
export function scoreInterviewProblem(
  problem: InterviewProblem,
  existingProblems: InterviewProblem[] = [],
): QualityScoreResult {
  const findings = findingsForInterviewCandidate(problem, existingProblems)
  const issues = findings.flatMap((finding) => {
    const issue = toIssue(finding)
    return issue ? [issue] : []
  })
  const reviewFlags = findings
    .filter((finding) => finding.severity !== 'finding')
    .map((finding) => finding.detail ?? finding.requirement)

  let score = 100
  for (const finding of findings) score -= scoreDelta(finding)

  const hasErrors = findings.some((finding) => finding.severity === 'error')
  const finalScore = Math.max(0, score)
  const needsHumanReview = hasErrors || reviewFlags.length > 0 || finalScore < 85

  return {
    score: finalScore,
    passed: !hasErrors && finalScore >= 70,
    needsHumanReview,
    issues,
    reviewFlags,
  }
}
