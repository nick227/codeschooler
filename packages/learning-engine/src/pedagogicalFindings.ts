import type { Challenge, InterviewProblem } from '@code-trainer/content-schema'
import { PREVIOUS_MILESTONE_FIXTURE } from './projectApplications'
import { readChallengeMeta } from './leetcodeCatalog'
import type { ContentCatalog } from './validate'
import type { GateFinding } from './gateFindings'

export type PedagogicalCode =
  | 'language_checks'
  | 'react_runtime'
  | 'duplicate_similarity'
  | 'hint_quality'
  | 'fixture_strength'
  | 'progression_mismatch'
  | 'title_uniqueness'
  | 'fixture_reuse'
  | 'hardcoded_reference'
  | 'hint_leak'
  | 'missing_progression'
  | 'thin_project'
  | 'legacy_project'
  | 'thin_application'
  | 'no_mistake_fixture'
  | 'instruction_without_file'
  | 'teaching_hint_shape'
  | 'missing_references'
  | 'missing_examples'
  | 'duplicate_examples_in_instruction'

/** Structured pedagogical finding — gate and batch both consume this shape. */
export interface PedagogicalFinding {
  concern: 'pedagogical'
  severity: 'error' | 'warning' | 'finding'
  code: PedagogicalCode
  file?: string
  itemId?: string
  requirement: string
  action: string
  detail?: string
}

function challengeFileHint(challengeId: string): string | undefined {
  if (challengeId.startsWith('js-project-')) return `content/javascript/projects/`
  if (challengeId.startsWith('js-interview-')) return `content/javascript/learn/leetcode/`
  if (challengeId.startsWith('js-project-')) return `content/javascript/projects/`
  return `content/javascript/learn/sections/`
}

function pillarOf(challengeId: string): 'learn' | 'projects' | 'interview' {
  if (challengeId.startsWith('js-project-')) return 'projects'
  // Former Interview coding challenges keep their IDs after Learn consolidation.
  return 'learn'
}

function normalizeTitle(title: string): string {
  return title.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
}

function requiresFullHintLadder(challenge: Challenge, interview?: unknown): boolean {
  return challenge.guidance === 'guided' || Boolean(interview) || challenge.id.startsWith('js-interview-')
}

const MIN_EARLY_HINT_PROSE_CHARS = 70
const MIN_LEVEL3_HINT_CHARS = 45
const MIN_SOLUTION_PROSE_CHARS = 50
const MIN_SOLUTION_PROSE_WORDS = 8

function stripStagePrefix(message: string): string {
  return message.trim().replace(/^(?:understand|approach|implement):\s*/i, '')
}

function isBareCodeLine(line: string): boolean {
  const row = line.trim()
  if (row.length === 0) return true
  if (/^(?:[{}()[\];]|\/\/|console\.\w+\s*\()/.test(row)) return true
  if (/^(?:(?:async\s+)?function\s+[a-zA-Z_$]|(?:const|let|var)\s+[a-zA-Z_$[{][\w$.,\s[\]{}]*=|class\s+[A-Z_$])/.test(row)) {
    return true
  }
  if (/^(?:if|else\s+if|for|while|switch|catch)\s*\(|^(?:else|do|try|finally)\s*\{|^case\s+[^:]+:|^throw\s+new\s+[A-Z_$]/.test(row)) {
    return true
  }
  if (/^return(?:\s*(?:[;{}()[\]`'"0-9]|$)|\s+[a-zA-Z_$][\w$.[\]()]*\s*(?:\(|\[|[+\-*/%&|^!<>=?.,:;]|$))/.test(row)) {
    return !/[.?]$/.test(row) || /[;{}()]$/.test(row)
  }
  return /^[a-zA-Z_$][\w$.[\]()]*\s*(?:=|\+=|-=|\*=|\/=|\+\+|--|\()/.test(row) && /[;{}()]$/.test(row)
}

function looksLikeBareCodeDump(message: string): boolean {
  const trimmed = stripStagePrefix(message)
  if (!trimmed) return true
  const withoutFences = trimmed.replace(/```[\s\S]*?```/g, '').trim()
  if (!withoutFences) return true
  return withoutFences.split('\n').every(isBareCodeLine)
}

function proseText(message: string): string {
  return stripStagePrefix(message)
    .replace(/```[\s\S]*?```/g, ' ')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => {
      if (!line) return false
      if (/^(?:Worked solution|Solution)(?:\s*[—–-][^\n]*)?:?$/i.test(line)) return false
      return !isBareCodeLine(line)
    })
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function hasProseExplanation(message: string): boolean {
  const prose = proseText(message)
  const words = prose.split(/\s+/).filter(Boolean)
  return prose.length >= MIN_SOLUTION_PROSE_CHARS && words.length >= MIN_SOLUTION_PROSE_WORDS
}

function hasCodeContent(message: string): boolean {
  const fenced = /```[^\n]*\r?\n([\s\S]*?)```/.exec(message)
  if (fenced && fenced[1]!.trim().length > 0) return true
  return message.split('\n').some((line) => line.trim().length > 0 && isBareCodeLine(line))
}

function tokenSet(text: string): Set<string> {
  const words = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((word) => word.length > 2)
  return new Set(words)
}

function jaccardSimilarity(left: Set<string>, right: Set<string>): number {
  if (left.size === 0 && right.size === 0) return 1
  let intersection = 0
  for (const item of left) {
    if (right.has(item)) intersection++
  }
  const union = left.size + right.size - intersection
  return union === 0 ? 0 : intersection / union
}

function allChallenges(catalog: ContentCatalog): Challenge[] {
  return [
    ...catalog.sections.flatMap((section) => section.lessons.flatMap((lesson) => lesson.challenges)),
    ...catalog.projects.flatMap((project) => project.milestones.map((milestone) => milestone.challenge)),
    ...catalog.interviewProblems.map((problem) => problem.challenge),
  ]
}

function learnChallengeFindings(challenge: Challenge, file: string | undefined, reference: string): PedagogicalFinding[] {
  const findings: PedagogicalFinding[] = []
  const normalizedSolution = reference.replace(/\s+/g, ' ').trim().replace(/;$/, '')
  const examples = challenge.examples
  if (!examples || examples.length === 0 || examples.some((example) => !example.output.trim())) {
    findings.push({
      concern: 'pedagogical',
      severity: 'error',
      code: 'missing_examples',
      file,
      itemId: challenge.id,
      requirement: 'Learn challenges require at least one structured example with a non-empty output',
      action: 'Add 1-3 structured examples ({ label?, input?, output, explanation? }) to the challenge',
    })
  } else {
    if (normalizedSolution.length > 0) {
      const leaksInExamples = examples.some((example) => {
        const combined = `${example.label ?? ''} ${example.input ?? ''} ${example.output} ${example.explanation ?? ''}`.replace(/\s+/g, ' ')
        return combined.includes(normalizedSolution)
      })
      if (leaksInExamples) {
        findings.push({
          concern: 'pedagogical',
          severity: 'error',
          code: 'hint_leak',
          file,
          itemId: challenge.id,
          requirement: 'Public examples must illustrate inputs/outputs without embedding referenceSolution code',
          action: 'Rewrite example fields to show behavior/output without quoting the full solution',
        })
      }
    }
    if (/^\s*Examples?(?:\s*\([^)]+\))?\s*:/im.test(challenge.instruction)) {
      findings.push({
        concern: 'pedagogical',
        severity: 'error',
        code: 'duplicate_examples_in_instruction',
        file,
        itemId: challenge.id,
        requirement: 'Use structured `examples` instead of duplicating an `Examples:` block inside `instruction`',
        action: 'Remove the standalone `Examples:` block from `instruction` and keep examples in `examples:`',
      })
    }
  }

  const refs = challenge.references
  if (!refs || refs.length === 0 || refs.some((ref) => !ref.title.trim() || !ref.summary.trim() || !ref.relevance?.trim())) {
    findings.push({
      concern: 'pedagogical',
      severity: 'error',
      code: 'missing_references',
      file,
      itemId: challenge.id,
      requirement: 'Learn challenges require tailored references with title, summary, and relevance',
      action: 'Add 2-4 specific ChallengeReference entries explaining what the block is and why it applies',
    })
  } else {
    if (normalizedSolution.length > 0) {
      const leaksSolution = refs.some((ref) => {
        const combined = `${ref.title} ${ref.summary} ${ref.relevance ?? ''}`.replace(/\s+/g, ' ')
        return combined.includes(normalizedSolution)
      })
      if (leaksSolution) {
        findings.push({
          concern: 'pedagogical',
          severity: 'error',
          code: 'hint_leak',
          file,
          itemId: challenge.id,
          requirement: 'Public references must teach concepts without embedding referenceSolution code',
          action: 'Rewrite reference title/summary/relevance to explain the concept without quoting the full solution',
        })
      }
    }
  }

  const hintsByLevel = new Map(challenge.hints.map((hint) => [hint.level, hint]))
  const missingLevels = ([1, 2, 3, 4] as const).filter((level) => !hintsByLevel.has(level))
  if (missingLevels.length > 0) {
    findings.push({
      concern: 'pedagogical',
      severity: 'error',
      code: 'hint_quality',
      file,
      itemId: challenge.id,
      requirement: 'All Learn challenges require a complete 4-level hint ladder (1–4)',
      action: 'Author hints for levels 1, 2, 3, and 4',
      detail: `missing levels: ${missingLevels.join(', ')}`,
    })
    return findings
  }

  const hint1 = hintsByLevel.get(1)!
  const hint2 = hintsByLevel.get(2)!
  const hint3 = hintsByLevel.get(3)!
  const hint4 = hintsByLevel.get(4)!

  for (const earlyHint of [hint1, hint2]) {
    const trimmed = earlyHint.message.trim()
    if (earlyHint.level === 1 && trimmed === reference) {
      continue
    }
    if (trimmed === reference || looksLikeBareCodeDump(earlyHint.message)) {
      findings.push({
        concern: 'pedagogical',
        severity: 'error',
        code: 'teaching_hint_shape',
        file,
        itemId: challenge.id,
        requirement: 'Learn hints at levels 1–2 must teach concepts/approach, not dump bare solution code',
        action: 'Rewrite early hints as explanatory prose without bare code dumps',
        detail: `level ${earlyHint.level}`,
      })
    } else {
      const proseLength = proseText(earlyHint.message).length
      if (proseLength < MIN_EARLY_HINT_PROSE_CHARS) {
        findings.push({
          concern: 'pedagogical',
          severity: 'error',
          code: 'hint_quality',
          file,
          itemId: challenge.id,
          requirement: `Learn hints at levels 1–2 must provide at least ${MIN_EARLY_HINT_PROSE_CHARS} characters of explanatory prose`,
          action: 'Expand the concept/approach explanation so a learner understands why before coding',
          detail: `level ${earlyHint.level} prose length ${proseLength}`,
        })
      }
    }
  }

  const msg3 = hint3.message.trim()
  const level3Problem =
    msg3.length < MIN_LEVEL3_HINT_CHARS
      ? `level 3 length ${msg3.length} (minimum ${MIN_LEVEL3_HINT_CHARS})`
      : msg3 === hint2.message.trim()
        ? 'level 3 duplicates level 2'
        : msg3 === hint4.message.trim()
          ? 'level 3 duplicates level 4'
          : undefined
  if (level3Problem) {
    findings.push({
      concern: 'pedagogical',
      severity: 'error',
      code: 'hint_quality',
      file,
      itemId: challenge.id,
      requirement: 'Learn level-3 hint must provide an actionable implementation blueprint distinct from levels 2 and 4',
      action: `Provide concrete structure or pseudocode of at least ${MIN_LEVEL3_HINT_CHARS} characters distinct from levels 2 and 4`,
      detail: level3Problem,
    })
  }

  const hasProse = hasProseExplanation(hint4.message)
  const hasCode = hasCodeContent(hint4.message)
  if (!hasProse || !hasCode) {
    const missingParts = [!hasProse && 'explanation', !hasCode && 'code'].filter(Boolean).join(' and ')
    findings.push({
      concern: 'pedagogical',
      severity: 'error',
      code: 'hint_quality',
      file,
      itemId: challenge.id,
      requirement: 'Level 4 worked solution must include both a clear explanation of why the solution works and working code',
      action: 'Add 2–4 sentences explaining why the solution works followed by a fenced code block',
      detail: `level 4 missing ${missingParts}`,
    })
  }

  return findings
}

/** Per-challenge pedagogical rules shared by gate and batch. */
export function findingsForChallenge(
  challenge: Challenge,
  interview?: Pick<InterviewProblem, 'id' | 'difficulty' | 'progression'>,
  options?: { isLearn?: boolean },
): PedagogicalFinding[] {
  const findings: PedagogicalFinding[] = []
  const file = challengeFileHint(challenge.id)
  const itemId = interview?.id ?? challenge.id
  const reference = challenge.authoring.referenceSolution.trim()
  const level1 = challenge.hints.find((hint) => hint.level === 1)
  const level2 = challenge.hints.find((hint) => hint.level === 2)

  if (interview && !interview.progression) {
    findings.push({
      concern: 'pedagogical',
      severity: 'error',
      code: 'missing_progression',
      file,
      itemId,
      requirement: 'Interview problems require an authored progression role',
      action: 'Set progression to intro, standard, transfer, or advanced',
    })
  }

  if (level1 && level1.message.trim() === reference) {
    findings.push({
      concern: 'pedagogical',
      severity: 'error',
      code: 'hint_leak',
      file,
      itemId: challenge.id,
      requirement: 'Level-1 hint must not reveal the full reference solution',
      action: 'Rewrite the level-1 hint as a nudge; keep the full answer at level 4 only',
    })
  }

  if (options?.isLearn) {
    findings.push(...learnChallengeFindings(challenge, file, reference))
  } else if (requiresFullHintLadder(challenge, interview)) {
    for (const hint of [level1, level2]) {
      if (!hint) continue
      if (looksLikeBareCodeDump(hint.message)) {
        findings.push({
          concern: 'pedagogical',
          severity: 'warning',
          code: 'teaching_hint_shape',
          file,
          itemId: challenge.id,
          requirement: 'Levels 1–2 should teach understanding/approach, not dump bare solution code',
          action: 'Rewrite early hints with Understand/Approach framing; keep full code for level 4',
          detail: `level ${hint.level}`,
        })
      }
    }

    const levels = new Set(challenge.hints.map((hint) => hint.level))
    const missing = ([1, 2, 3, 4] as const).filter((level) => !levels.has(level))
    if (missing.length > 0) {
      findings.push({
        concern: 'pedagogical',
        severity: 'error',
        code: 'hint_quality',
        file,
        itemId: challenge.id,
        requirement: 'Guided and interview challenges require a complete hint ladder at levels 1–4',
        action: 'Add ascending hints for every missing level',
        detail: `missing levels: ${missing.join(', ')} (have ${challenge.hints.length})`,
      })
    } else if (interview) {
      const level4 = challenge.hints.find((hint) => hint.level === 4)
      if (level4 && !hasCodeContent(level4.message)) {
        findings.push({
          concern: 'pedagogical',
          severity: 'warning',
          code: 'hint_quality',
          file,
          itemId: challenge.id,
          requirement: 'Level 4 hint should contain reference code syntax or a return statement',
          action: 'Include actionable solution syntax in the level-4 hint',
        })
      }
    }
  }

  if (challenge.authoring.acceptedSolutions.length === 0 || challenge.authoring.rejectedSolutions.length === 0) {
    findings.push({
      concern: 'pedagogical',
      severity: 'error',
      code: 'fixture_strength',
      file,
      itemId: challenge.id,
      requirement: 'Challenges need accepted and rejected authoring fixtures',
      action: 'Add at least one accepted and one rejected solution fixture',
    })
  }

  if (interview?.progression === 'intro' && interview.difficulty === 'hard') {
    findings.push({
      concern: 'pedagogical',
      severity: 'error',
      code: 'progression_mismatch',
      file,
      itemId,
      requirement: 'Intro progression cannot use hard difficulty',
      action: 'Lower difficulty or change progression role',
    })
  }
  if (
    interview?.progression === 'advanced' &&
    (interview.difficulty === 'easy' || interview.difficulty === 'beginner')
  ) {
    findings.push({
      concern: 'pedagogical',
      severity: 'error',
      code: 'progression_mismatch',
      file,
      itemId,
      requirement: 'Advanced progression cannot use easy difficulty',
      action: 'Raise difficulty or change progression role',
    })
  }
  if (
    interview?.progression === 'intro' &&
    challenge.difficultyScore !== undefined &&
    challenge.difficultyScore > 40
  ) {
    findings.push({
      concern: 'pedagogical',
      severity: 'warning',
      code: 'progression_mismatch',
      file,
      itemId,
      requirement: 'Intro problems should keep difficultyScore at or below 40',
      action: 'Lower difficultyScore or change progression role',
      detail: `difficultyScore ${challenge.difficultyScore}`,
    })
  }

  const hardcoded =
    /return\s+[[{'"]/.test(reference) &&
    challenge.checks.every((check) => check.type === 'functionReturns') &&
    challenge.checks.length === 1
  if (hardcoded && reference.split('\n').filter((line) => line.trim()).length <= 3) {
    findings.push({
      concern: 'pedagogical',
      severity: 'finding',
      code: 'hardcoded_reference',
      file,
      itemId: challenge.id,
      requirement: 'Reference solutions should not look like a single hardcoded return for a lone functionReturns check',
      action: 'Add richer checks or a non-trivial reference implementation before publish',
    })
  }

  return findings
}

export function findingsForSimilarity(
  problem: InterviewProblem,
  existingProblems: InterviewProblem[],
): PedagogicalFinding[] {
  const findings: PedagogicalFinding[] = []
  const titleTokens = tokenSet(problem.title)
  const instructionTokens = tokenSet(problem.challenge.instruction)

  for (const existing of existingProblems) {
    if (existing.id === problem.id) continue
    const titleSim = jaccardSimilarity(titleTokens, tokenSet(existing.title))
    const instructionSim = jaccardSimilarity(instructionTokens, tokenSet(existing.challenge.instruction))

    if (titleSim > 0.85 || instructionSim > 0.8) {
      findings.push({
        concern: 'pedagogical',
        severity: 'error',
        code: 'duplicate_similarity',
        itemId: problem.id,
        requirement: 'Interview problems must not duplicate existing titles or instructions',
        action: 'Rewrite the candidate or reject the duplicate',
        detail: `too similar to "${existing.title}" (${existing.id}); title ${(titleSim * 100).toFixed(0)}%, instruction ${(instructionSim * 100).toFixed(0)}%`,
      })
    } else if (titleSim > 0.6 || instructionSim > 0.6) {
      findings.push({
        concern: 'pedagogical',
        severity: 'warning',
        code: 'duplicate_similarity',
        itemId: problem.id,
        requirement: 'Interview problems should stay clearly distinct from existing catalog entries',
        action: 'Differentiate title and instruction wording',
        detail: `moderate similarity to "${existing.title}"`,
      })
    }
  }

  return findings
}

/** Cross-challenge catalog checks (titles, fixture reuse) plus per-item rules. */
export function findingsForCatalog(catalog: ContentCatalog): PedagogicalFinding[] {
  const findings: PedagogicalFinding[] = []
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
    // Allow one guided Learn title to coexist with one former Interview practice id.
    const teaching = owners.filter((id) => !id.startsWith('js-interview-'))
    const practice = owners.filter((id) => id.startsWith('js-interview-'))
    if (teaching.length <= 1 && practice.length <= 1 && teaching.length + practice.length === owners.length) {
      continue
    }
    const title = keyedTitle.slice(keyedTitle.indexOf(':') + 1)
    findings.push({
      concern: 'pedagogical',
      severity: 'error',
      code: 'title_uniqueness',
      itemId: owners.join(', '),
      requirement: 'Activity titles must be unique within a pillar after normalization',
      action: 'Rename duplicate titles so catalog entries stay distinguishable',
      detail: `duplicate title "${title}"`,
    })
  }

  for (const challenge of challenges) {
    const typeChecks = challenge.checks.filter((check) => check.type === 'typeCheck').length
    const isTypeScript = challenge.language === 'typescript'
    if (isTypeScript === (typeChecks > 0)) continue
    findings.push({
      concern: 'pedagogical',
      severity: 'error',
      code: 'language_checks',
      file: challengeFileHint(challenge.id),
      itemId: challenge.id,
      requirement: isTypeScript
        ? 'A TypeScript challenge must include a typeCheck check, so the compiler takes part in Judgment (docs/39)'
        : 'Only TypeScript challenges can use typeCheck; JavaScript is never type-checked',
      action: isTypeScript
        ? 'Add `- type: typeCheck` to checks, with typeTests if the types must reject misuse'
        : 'Remove the typeCheck check, or set language: typescript',
    })
  }

  for (const challenge of challenges) {
    const react = challenge.runtime.libraries?.includes('react') === true
    const renders = challenge.checks.some((check) => check.type === 'renders')
    const problems: string[] = []
    if (react && challenge.language !== 'typescript') problems.push('set language: typescript (React work is written in TSX)')
    if (react && challenge.runtime.environment !== 'dom') problems.push('set runtime.environment: dom')
    if (react && challenge.runtime.capabilities.timers !== true) problems.push('set runtime.capabilities.timers: true (React schedules updates with timers)')
    if (renders && !react) problems.push("add runtime.libraries: [react], or remove the renders check")
    if (problems.length === 0) continue
    findings.push({
      concern: 'pedagogical',
      severity: 'error',
      code: 'react_runtime',
      file: challengeFileHint(challenge.id),
      itemId: challenge.id,
      requirement: 'A React challenge must be TypeScript, run in the DOM with timers on, and only React challenges can use renders checks (docs/40)',
      action: problems.join('; '),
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
      // Project milestones reject the previous milestone's tree on purpose: it is
      // that milestone's accepted solution, proving each milestone adds behavior.
      if (fixture.name === PREVIOUS_MILESTONE_FIXTURE) continue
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
      code: 'fixture_reuse',
      itemId: [...distinctChallenges].join(', '),
      requirement: 'Authoring fixtures must not reuse identical source across different challenges',
      action: 'Give each challenge its own accepted/rejected fixture sources',
      detail: owners.join('; '),
    })
  }

  for (const project of catalog.projects) {
    if (project.milestones.length < 2) {
      findings.push({
        concern: 'pedagogical',
        severity: 'error',
        code: 'thin_project',
        file: 'content/javascript/projects/',
        itemId: project.id,
        requirement: 'Projects need at least two milestones (working multi-stage deliverable)',
        action: 'Add validation, state, DOM, or composition milestones — not a single Learn drill',
        detail: `milestones ${project.milestones.length}`,
      })
    }
    if (!project.application) {
      findings.push({
        concern: 'pedagogical',
        severity: 'error',
        code: 'legacy_project',
        file: 'content/javascript/projects/',
        itemId: project.id,
        requirement: 'Projects are multi-file applications; single-buffer drills belong in Learn',
        action: 'Author an application tree (starter, solutions, checks) or move the challenges into a Learn section',
      })
      continue
    }
    if (project.milestones.length < 3) {
      findings.push({
        concern: 'pedagogical',
        severity: 'error',
        code: 'thin_application',
        file: 'content/javascript/projects/',
        itemId: project.id,
        requirement: 'Application projects need at least three cumulative milestones',
        action: 'Grow the application with further milestones that build on the same files',
        detail: `milestones ${project.milestones.length}`,
      })
    }
    const authoredMistakes = project.milestones.reduce((count, milestone) => count + (milestone.fixtures?.rejected.length ?? 0), 0)
    if (authoredMistakes === 0) {
      findings.push({
        concern: 'pedagogical',
        severity: 'error',
        code: 'no_mistake_fixture',
        file: 'content/javascript/projects/',
        itemId: project.id,
        requirement: 'Each application needs at least one authored rejected fixture for a realistic mistake',
        action: 'Add milestone fixtures.rejected with a plausible wrong tree that the checks must catch',
      })
    }
    for (const milestone of project.milestones) {
      const names = (milestone.focusPaths ?? []).map((path) => path.split('/').pop() ?? path)
      const instruction = milestone.challenge.instruction
      if (names.length > 0 && !names.some((name) => instruction.includes(name))) {
        findings.push({
          concern: 'pedagogical',
          severity: 'warning',
          code: 'instruction_without_file',
          file: 'content/javascript/projects/',
          itemId: milestone.challenge.id,
          requirement: 'Milestone instructions should name the file the learner edits',
          action: `Mention ${names.join(' or ')} in the instruction`,
        })
      }
    }
  }

  const learnChallengeIds = new Set(
    catalog.sections.flatMap((section) =>
      section.lessons.flatMap((lesson) => lesson.challenges.map((challenge) => challenge.id)),
    ),
  )
  const interviewByChallengeId = new Map(
    catalog.interviewProblems.map((problem) => [problem.challenge.id, problem] as const),
  )
  for (const challenge of challenges) {
    const fromInterview = interviewByChallengeId.get(challenge.id)
    const meta = readChallengeMeta(challenge)
    const fromTags =
      !fromInterview && meta.difficulty
        ? {
            id: challenge.id.replace(/-001$/, ''),
            difficulty: meta.difficulty as InterviewProblem['difficulty'],
            progression: meta.progression as InterviewProblem['progression'] | undefined,
          }
        : undefined
    findings.push(
      ...findingsForChallenge(challenge, fromInterview ?? fromTags, {
        isLearn: learnChallengeIds.has(challenge.id),
      }),
    )
  }

  return findings
}

export function findingsForInterviewCandidate(
  problem: InterviewProblem,
  existingProblems: InterviewProblem[] = [],
): PedagogicalFinding[] {
  return [
    ...findingsForChallenge(problem.challenge, problem, { isLearn: true }),
    ...findingsForSimilarity(problem, existingProblems),
  ]
}

export function toGateFindings(findings: PedagogicalFinding[]): GateFinding[] {
  return findings.map(({ code: _code, ...finding }) => finding)
}
