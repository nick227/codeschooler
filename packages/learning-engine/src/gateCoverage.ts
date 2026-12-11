import { readFileSync } from 'fs'
import { load as parseYaml } from 'js-yaml'
import { join } from 'path'
import { CONTENT_ROOT } from './contentPaths'
import type { ContentCatalog } from './validate'
import type { GateFinding } from './gateFindings'

interface PatternTarget {
  status?: string
  target?: { easy?: number; medium?: number; hard?: number }
  notes?: string
}

interface CoverageDoc {
  patterns?: Record<string, PatternTarget>
}

export function runCoverageGate(catalog: ContentCatalog): GateFinding[] {
  const findings: GateFinding[] = []
  const doc = parseYaml(readFileSync(join(CONTENT_ROOT, 'coverage-targets.yaml'), 'utf8')) as CoverageDoc
  const patterns = doc.patterns ?? {}
  const byPattern = new Map<string, { easy: number; medium: number; hard: number }>()

  for (const problem of catalog.interviewProblems) {
    const bucket = byPattern.get(problem.pattern) ?? { easy: 0, medium: 0, hard: 0 }
    if (problem.difficulty === 'easy' || problem.difficulty === 'beginner') bucket.easy += 1
    else if (problem.difficulty === 'medium') bucket.medium += 1
    else if (problem.difficulty === 'hard') bucket.hard += 1
    byPattern.set(problem.pattern, bucket)
  }

  for (const [pattern, spec] of Object.entries(patterns)) {
    if (spec.status !== 'active' || !spec.target) continue
    const counts = byPattern.get(pattern) ?? { easy: 0, medium: 0, hard: 0 }
    for (const difficulty of ['easy', 'medium', 'hard'] as const) {
      const want = spec.target[difficulty] ?? 0
      const have = counts[difficulty]
      if (want > 0 && have < want) {
        findings.push({
          concern: 'coverage',
          severity: 'finding',
          file: 'content/coverage-targets.yaml',
          itemId: pattern,
          requirement: `Active pattern needs ≥${want} ${difficulty} problems`,
          action: 'Author additional interview problems or adjust the coverage target deliberately',
          detail: `have ${have}`,
        })
      }
    }
  }

  return findings
}
