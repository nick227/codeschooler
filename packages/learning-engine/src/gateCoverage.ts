import { readFileSync } from 'fs'
import { load as parseYaml } from 'js-yaml'
import { join } from 'path'
import { CONTENT_ROOT } from './contentPaths'
import { readChallengeMeta } from './leetcodeCatalog'
import type { ContentCatalog } from './validate'
import type { GateFinding } from './gateFindings'

interface PatternTarget {
  status?: string
  target?: { easy?: number; medium?: number; hard?: number }
}

interface CoverageDoc {
  patterns?: Record<string, PatternTarget>
}

interface CoverageBaseline {
  allowedInterviewGaps?: string[]
  uncoveredSkills?: string[]
}

function gapKey(itemId: string, requirement: string, detail?: string): string {
  return `${itemId}|${requirement}|${detail ?? ''}`
}

export function runCoverageGate(catalog: ContentCatalog): GateFinding[] {
  const findings: GateFinding[] = []
  const doc = parseYaml(readFileSync(join(CONTENT_ROOT, 'coverage-targets.yaml'), 'utf8')) as CoverageDoc
  const baseline = parseYaml(readFileSync(join(CONTENT_ROOT, 'coverage-baseline.yaml'), 'utf8')) as CoverageBaseline
  const allowedGaps = new Set(baseline.allowedInterviewGaps ?? [])
  const allowedUncovered = new Set(baseline.uncoveredSkills ?? [])
  const patterns = doc.patterns ?? {}
  const byPattern = new Map<string, { easy: number; medium: number; hard: number }>()

  const bumpDifficulty = (pattern: string, difficulty: string) => {
    const bucket = byPattern.get(pattern) ?? { easy: 0, medium: 0, hard: 0 }
    if (difficulty === 'easy' || difficulty === 'beginner') bucket.easy += 1
    else if (difficulty === 'medium') bucket.medium += 1
    else if (difficulty === 'hard') bucket.hard += 1
    byPattern.set(pattern, bucket)
  }

  // Prefer Learn-owned pattern tags (incl. LeetCode module); keep Interview counts
  // during transition so coverage never drops simply because files moved.
  for (const section of catalog.sections) {
    for (const lesson of section.lessons) {
      for (const challenge of lesson.challenges) {
        const meta = readChallengeMeta(challenge)
        if (meta.pattern && meta.difficulty) bumpDifficulty(meta.pattern, meta.difficulty)
      }
    }
  }

  for (const problem of catalog.interviewProblems) {
    bumpDifficulty(problem.pattern, problem.difficulty)
  }

  for (const [pattern, spec] of Object.entries(patterns)) {
    if (spec.status !== 'active' || !spec.target) continue
    const counts = byPattern.get(pattern) ?? { easy: 0, medium: 0, hard: 0 }
    for (const difficulty of ['easy', 'medium', 'hard'] as const) {
      const want = spec.target[difficulty] ?? 0
      const have = counts[difficulty]
      if (want > 0 && have < want) {
        const requirement = `Active pattern needs ≥${want} ${difficulty} problems`
        const detail = `have ${have}`
        const key = gapKey(pattern, requirement, detail)
        const isRegression = !allowedGaps.has(key)
        findings.push({
          concern: 'coverage',
          severity: isRegression ? 'error' : 'finding',
          file: 'content/coverage-targets.yaml',
          itemId: pattern,
          requirement,
          action: isRegression
            ? 'New coverage regression — restore content or update coverage-baseline.yaml deliberately'
            : 'Known baseline gap — author content when expanding this pattern',
          detail,
        })
      }
    }
  }

  const skillHits = new Map(catalog.skills.map((skill) => [skill.id, 0]))
  const bump = (ids: string[]) => {
    for (const id of ids) skillHits.set(id, (skillHits.get(id) ?? 0) + 1)
  }
  for (const section of catalog.sections) {
    for (const lesson of section.lessons) {
      for (const challenge of lesson.challenges) bump(challenge.skills)
    }
  }
  for (const project of catalog.projects) bump(project.skills)
  for (const problem of catalog.interviewProblems) bump(problem.challenge.skills)
  for (const quiz of catalog.quizSets) {
    for (const question of quiz.questions) bump(question.skills)
  }

  for (const [skillId, count] of skillHits) {
    if (count > 0) continue
    const isRegression = !allowedUncovered.has(skillId)
    findings.push({
      concern: 'coverage',
      severity: isRegression ? 'error' : 'finding',
      file: 'content/skills.yaml',
      itemId: skillId,
      requirement: 'Every canonical skill should appear in at least one activity',
      action: isRegression
        ? 'Map the skill into Learn/Projects/Interview/Knowledge or update coverage-baseline.yaml'
        : 'Known uncovered skill in baseline',
    })
  }

  for (const category of catalog.categories) {
    const projects = catalog.projects.filter((project) => project.category === category.id).length
    const knowledge = catalog.quizSets.filter((quiz) => quiz.category === category.id).length
    if (projects === 0 && knowledge === 0) {
      findings.push({
        concern: 'coverage',
        severity: 'finding',
        file: 'content/categories.yaml',
        itemId: category.id,
        requirement: 'Category has no Projects or Knowledge modules yet',
        action: 'Optional — add pillar content when expanding this subject',
      })
    }
  }

  return findings
}
