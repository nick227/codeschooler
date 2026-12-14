import type { Challenge, QuizSet } from '@code-trainer/content-schema'
import { isEmbeddedProgram, splitProse } from '@code-trainer/language-javascript/src/inlineCode'
import type { GateFinding } from './gateFindings'
import type { ContentCatalog } from './validate'
import { getInterviewContent } from './interview/content'

/**
 * Code presentation standard (Knowledge and Interview).
 *
 * A prompt is conversational ("What does this print?"); the program it refers
 * to lives in the question's `code` field, where it keeps its lines and is
 * never captioned or read aloud. Short expressions stay inline. A program
 * written inline, or as a bare string, collapses onto one long line.
 *
 * - Knowledge questions and Interview items: an inline or bare program is an
 *   error. Answer options and explanations may use a ```fenced``` block (an
 *   option cannot carry its own `code` field); prompts and spoken lines may not.
 * - Projects instructions and hints: an inline program is an error (project
 *   hints render through the shared RichText).
 * - Learn instructions and hints: still a warning until the Learn hint ladder
 *   renders fenced blocks and the remaining Learn hints are migrated.
 */

type Rule = 'spoken' | 'written'

interface Problem { path: string; kind: 'inline' | 'bare' | 'fence'; code: string }

function problemsIn(text: string, path: string, rule: Rule): Problem[] {
  const problems: Problem[] = []
  const segments = splitProse(text)
  const hasFence = segments.some((segment) => segment.kind === 'fence')
  if (!hasFence && isEmbeddedProgram(text)) return [{ path, kind: 'bare', code: text }]
  for (const segment of segments) {
    if (segment.kind === 'inline' && isEmbeddedProgram(segment.code)) problems.push({ path, kind: 'inline', code: segment.code })
    if (segment.kind === 'fence' && rule === 'spoken') problems.push({ path, kind: 'fence', code: segment.code })
  }
  return problems
}

/** Spoken or captioned keys: the interviewer's lines and the prompts that become them. */
const SPOKEN_KEYS = new Set(['interviewer', 'prompt', 'line', 'hints', 'clarify', 'example', 'constraints'])

/** Every string under `value` except code sources, with the rule its nearest key implies. */
function walkStrings(value: unknown, path: string, rule: Rule, visit: (text: string, path: string, rule: Rule) => void) {
  if (typeof value === 'string') { visit(value, path, rule); return }
  if (Array.isArray(value)) { value.forEach((child, index) => walkStrings(child, `${path}[${index}]`, rule, visit)); return }
  if (!value || typeof value !== 'object') return
  for (const [key, child] of Object.entries(value)) {
    if (key === 'code' || key === 'source' || key === 'id' || key === 'ref') continue
    walkStrings(child, path ? `${path}.${key}` : key, SPOKEN_KEYS.has(key) ? 'spoken' : key === 'options' || key === 'items' || key === 'left' || key === 'right' || key === 'answer' ? 'written' : rule, visit)
  }
}

const describe = (problem: Problem) => {
  const excerpt = problem.code.replace(/\s+/g, ' ').trim()
  const short = excerpt.length > 70 ? `${excerpt.slice(0, 67)}…` : excerpt
  const what = problem.kind === 'fence' ? 'fenced block in a spoken line' : problem.kind === 'bare' ? 'bare program' : 'inline program'
  return `${problem.path}: ${what} \`${short}\``
}

function questionFindings(quiz: QuizSet): GateFinding[] {
  return quiz.questions.flatMap((question) => {
    const problems: Problem[] = []
    walkStrings(question, '', 'written', (text, path, rule) => problems.push(...problemsIn(text, path, path === 'prompt' ? 'spoken' : rule)))
    return problems.map((problem): GateFinding => ({
      concern: 'pedagogical', severity: 'error', file: `content/knowledge/ (${quiz.id})`, itemId: question.id,
      requirement: 'Knowledge prompts are conversational; programs are shown as code blocks',
      action: problem.path === 'prompt'
        ? 'Move the program into the question’s code field ({ language, source }) and keep the prompt to the question'
        : 'Keep short expressions inline; write a program as a multi-line ```fenced``` block',
      detail: describe(problem),
    }))
  })
}

function interviewFindings(): GateFinding[] {
  let banks
  try { banks = getInterviewContent().banks } catch { return [] }
  return banks.flatMap((bank) => bank.items.flatMap((item) => {
    const problems: Problem[] = []
    walkStrings(item, '', 'written', (text, path, rule) => problems.push(...problemsIn(text, path, rule)))
    return problems.map((problem): GateFinding => ({
      concern: 'pedagogical', severity: 'error', file: `content/interview/banks/ (${bank.id})`, itemId: item.id,
      requirement: 'Interview lines are conversational; programs are shown in the activity area',
      action: problem.kind === 'fence' || /(^|\.)(interviewer|prompt)$/.test(problem.path)
        ? 'Move the program into the item’s code field and let the interviewer refer to it'
        : 'Keep short expressions inline; write a program as a multi-line ```fenced``` block',
      detail: describe(problem),
    }))
  }))
}

function challengeFindings(challenge: Challenge, severity: GateFinding['severity']): GateFinding[] {
  const texts = [
    { path: 'instruction', text: challenge.instruction },
    ...challenge.hints.map((hint, index) => ({ path: `hints[${index}].message`, text: hint.message })),
  ]
  return texts.flatMap(({ path, text }) => splitProse(text)
    .flatMap((segment) => segment.kind === 'inline' && isEmbeddedProgram(segment.code) ? [{ path, kind: 'inline' as const, code: segment.code }] : [])
    .map((problem): GateFinding => ({
      concern: 'pedagogical', severity, itemId: challenge.id,
      requirement: 'Programs in instructions and hints read better as code blocks',
      action: 'Write the program as a multi-line ```fenced``` block',
      detail: describe(problem),
    })))
}

export function runInlineCodeGate(catalog: ContentCatalog): GateFinding[] {
  const learn = [
    ...catalog.sections.flatMap((section) => section.lessons.flatMap((lesson) => lesson.challenges)),
    ...catalog.interviewProblems.map((problem) => problem.challenge),
  ]
  const projects = catalog.projects.flatMap((project) => project.milestones.map((milestone) => milestone.challenge))
  return [
    ...catalog.quizSets.flatMap(questionFindings),
    ...interviewFindings(),
    ...projects.flatMap((challenge) => challengeFindings(challenge, 'error')),
    ...learn.flatMap((challenge) => challengeFindings(challenge, 'warning')),
  ]
}
