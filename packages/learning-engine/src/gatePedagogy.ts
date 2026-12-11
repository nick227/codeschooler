import type { Challenge } from '@code-trainer/content-schema'
import type { ContentCatalog } from './validate'
import type { GateFinding } from './gateFindings'
import { runSharedQualityChecks } from './qualityChecks'

function challengeFileHint(challengeId: string): string | undefined {
  if (challengeId.startsWith('js-project-')) return `content/javascript/projects/`
  if (challengeId.startsWith('js-interview-')) return `content/javascript/interview/`
  return `content/javascript/learn/sections/`
}

function checkChallenge(challenge: Challenge): GateFinding[] {
  const findings: GateFinding[] = []
  const file = challengeFileHint(challenge.id)
  const reference = challenge.authoring.referenceSolution.trim()
  const level1 = challenge.hints.find((hint) => hint.level === 1)

  if (level1 && level1.message.trim() === reference) {
    findings.push({
      concern: 'pedagogical',
      severity: 'error',
      file,
      itemId: challenge.id,
      requirement: 'Level-1 hint must not reveal the full reference solution',
      action: 'Rewrite the level-1 hint as a nudge; keep the full answer at level 4 only',
    })
  }

  if (challenge.guidance === 'guided' && challenge.hints.length === 0) {
    findings.push({
      concern: 'pedagogical',
      severity: 'error',
      file,
      itemId: challenge.id,
      requirement: 'Guided challenges require an authored hint ladder',
      action: 'Add ascending hints at levels 1–4',
    })
  }

  if (challenge.authoring.acceptedSolutions.length === 0 || challenge.authoring.rejectedSolutions.length === 0) {
    findings.push({
      concern: 'pedagogical',
      severity: 'error',
      file,
      itemId: challenge.id,
      requirement: 'Challenges need accepted and rejected authoring fixtures',
      action: 'Add at least one accepted and one rejected solution fixture',
    })
  }

  return findings
}

export function runPedagogicalGate(catalog: ContentCatalog): GateFinding[] {
  const challenges: Challenge[] = [
    ...catalog.sections.flatMap((section) => section.lessons.flatMap((lesson) => lesson.challenges)),
    ...catalog.projects.flatMap((project) => project.milestones.map((milestone) => milestone.challenge)),
    ...catalog.interviewProblems.map((problem) => problem.challenge),
  ]
  return [...challenges.flatMap(checkChallenge), ...runSharedQualityChecks(catalog)]
}
