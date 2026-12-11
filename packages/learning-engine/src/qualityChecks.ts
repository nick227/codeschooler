import type { Challenge } from '@code-trainer/content-schema'
import type { ContentCatalog } from './validate'
import type { GateFinding } from './gateFindings'

function allChallenges(catalog: ContentCatalog): Challenge[] {
  return [
    ...catalog.sections.flatMap((section) => section.lessons.flatMap((lesson) => lesson.challenges)),
    ...catalog.projects.flatMap((project) => project.milestones.map((milestone) => milestone.challenge)),
    ...catalog.interviewProblems.map((problem) => problem.challenge),
  ]
}

function normalizeTitle(title: string): string {
  return title.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
}

function pillarOf(challengeId: string): 'learn' | 'projects' | 'interview' {
  if (challengeId.startsWith('js-project-')) return 'projects'
  if (challengeId.startsWith('js-interview-')) return 'interview'
  return 'learn'
}

/** Deterministic anti-superficial checks shared across pillars. */
export function runSharedQualityChecks(catalog: ContentCatalog): GateFinding[] {
  const findings: GateFinding[] = []
  const challenges = allChallenges(catalog)

  const titles = new Map<string, string[]>()
  for (const challenge of challenges) {
    const key = `${pillarOf(challenge.id)}:${normalizeTitle(challenge.title)}`
    const owners = titles.get(key) ?? []
    owners.push(challenge.id)
    titles.set(key, owners)
  }
  for (const [keyedTitle, owners] of titles) {
    if (owners.length < 2) continue
    const title = keyedTitle.slice(keyedTitle.indexOf(':') + 1)
    findings.push({
      concern: 'pedagogical',
      severity: 'error',
      itemId: owners.join(', '),
      requirement: 'Activity titles must be unique within a pillar after normalization',
      action: 'Rename duplicate titles so catalog entries stay distinguishable',
      detail: `duplicate title "${title}"`,
    })
  }

  const fixtureSources = new Map<string, string[]>()
  for (const challenge of challenges) {
    for (const fixture of [
      ...challenge.authoring.acceptedSolutions,
      ...challenge.authoring.rejectedSolutions,
    ]) {
      const key = fixture.source.trim()
      if (!key) continue
      const owners = fixtureSources.get(key) ?? []
      owners.push(`${challenge.id}:${fixture.name}`)
      fixtureSources.set(key, owners)
    }
  }
  for (const [, owners] of fixtureSources) {
    const distinctChallenges = new Set(owners.map((owner) => owner.split(':')[0]))
    if (distinctChallenges.size < 2) continue
    findings.push({
      concern: 'pedagogical',
      severity: 'error',
      itemId: [...distinctChallenges].join(', '),
      requirement: 'Authoring fixtures must not reuse identical source across different challenges',
      action: 'Give each challenge its own accepted/rejected fixture sources',
      detail: owners.join('; '),
    })
  }

  for (const challenge of challenges) {
    const reference = challenge.authoring.referenceSolution.trim()
    const hardcoded =
      /return\s+[\[{'\"]/.test(reference) &&
      challenge.checks.every((check) => check.type === 'functionReturns') &&
      challenge.checks.length === 1

    if (hardcoded && reference.split('\n').filter((line) => line.trim()).length <= 3) {
      findings.push({
        concern: 'pedagogical',
        severity: 'finding',
        itemId: challenge.id,
        requirement: 'Reference solutions should not look like a single hardcoded return for a lone functionReturns check',
        action: 'Add richer checks or a non-trivial reference implementation before publish',
      })
    }

    for (const problem of catalog.interviewProblems) {
      if (problem.challenge.id !== challenge.id || !problem.progression) continue
      if (problem.progression === 'intro' && problem.difficulty === 'hard') {
        findings.push({
          concern: 'pedagogical',
          severity: 'error',
          itemId: problem.id,
          requirement: 'Intro progression cannot use hard difficulty',
          action: 'Lower difficulty or change progression role',
        })
      }
      if (problem.progression === 'advanced' && (problem.difficulty === 'easy' || problem.difficulty === 'beginner')) {
        findings.push({
          concern: 'pedagogical',
          severity: 'error',
          itemId: problem.id,
          requirement: 'Advanced progression cannot use easy difficulty',
          action: 'Raise difficulty or change progression role',
        })
      }
    }
  }

  return findings
}
