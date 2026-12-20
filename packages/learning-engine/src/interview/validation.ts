import { CONSULTATION_TOPICS, normalizeFactual, type FactualAnswer, type InterviewQuestion, type InterviewLength, type Seniority } from '@code-trainer/content-schema'
import type { GateFinding } from '../gateFindings'
import { loadCategories } from '../loader'
import { getChallenge, getQuizSet, listSections } from '../queries'
import { getInterviewContent, type ResolvedInterviewItem } from './content'
import { inScope, planInterview } from './planner'

const FILE = 'content/interview'
/** Route words under /interview/ that item ids may never shadow. */
export const RESERVED_INTERVIEW_SEGMENTS = ['setup', 'room', 'review', 'history', 'local', 'resume'] as const
const LENGTHS: InterviewLength[] = ['short', 'standard', 'long']
/** Plans depend on the seed, so the coverage dry run tries several. */
const GATE_SEEDS = Array.from({ length: 16 }, (_, index) => `gate-${index}`)

function error(itemId: string, requirement: string, action: string, detail?: string): GateFinding {
  return { concern: 'structural', severity: 'error', file: FILE, itemId, requirement, action, ...(detail ? { detail } : {}) }
}

/** Problems in a question's own answer key (unknown option ids and similar). */
export function questionKeyProblems(question: InterviewQuestion): string[] {
  const problems: string[] = []
  if ('correctOptionIds' in question.answer && 'options' in question) {
    const ids = new Set(question.options.map((option) => option.id))
    if (ids.size !== question.options.length) problems.push('duplicate option ids')
    for (const id of question.answer.correctOptionIds) if (!ids.has(id)) problems.push(`answer references unknown option ${id}`)
    if (question.type !== 'multiple-select' && question.answer.correctOptionIds.length !== 1) problems.push(`${question.type} needs exactly one correct option`)
  }
  if ('orderedItemIds' in question.answer && 'items' in question) {
    const ids = question.items.map((item) => item.id).sort().join(',')
    if ([...question.answer.orderedItemIds].sort().join(',') !== ids) problems.push('ordering answer must list every item exactly once')
  }
  if ('pairs' in question.answer && 'left' in question) {
    const left = new Set(question.left.map((item) => item.id))
    const right = new Set(question.right.map((item) => item.id))
    for (const pair of question.answer.pairs) if (!left.has(pair.leftId) || !right.has(pair.rightId)) problems.push(`unknown matching pair ${pair.leftId}:${pair.rightId}`)
  }
  return problems
}

/** Snippet languages that don't tie an item to a programming language. */
export const NEUTRAL_CODE_LANGUAGES = ['text', 'shell', 'bash', 'http', 'json', 'yaml', 'dockerfile'] as const
/** Snippet languages that are dialects of an interview language: TSX is TypeScript with JSX. */
const SNIPPET_DIALECTS: Record<string, string> = { tsx: 'typescript', ts: 'typescript', jsx: 'javascript', js: 'javascript' }
const snippetLanguage = (language: string): string => SNIPPET_DIALECTS[language] ?? language

/** Code that only makes sense with a technology: items showing it must carry that tag. */
export const TECHNOLOGY_FINGERPRINTS: Record<string, RegExp> = {
  nodejs: /\bapp\.(get|post|put|patch|delete|use)\(|from ['"]node:|\brequire\(|process\.(nextTick|env)\b/,
  react: /\buse(State|Effect|Memo|Callback|Context|Ref|Reducer)\(|\bclassName=/,
  angular: /@Component\b|\bngOnInit\b|\*ngFor|ChangeDetectionStrategy|\binject\(/,
}

/** Technologies an item's code or prompt clearly uses but that it isn't tagged with. */
export function missingTechnologyTags(item: Pick<ResolvedInterviewItem, 'technologies' | 'code' | 'interviewer'>): string[] {
  const text = `${item.interviewer}\n${item.code?.source ?? ''}`
  return Object.entries(TECHNOLOGY_FINGERPRINTS).filter(([technology, pattern]) => !item.technologies.includes(technology) && pattern.test(text)).map(([technology]) => technology)
}

/** Lower-case word tokens of an item's prompt, for near-duplicate detection. */
export function promptTokens(item: Pick<ResolvedInterviewItem, 'interviewer' | 'question' | 'code'>): Set<string> {
  const text = [item.interviewer, item.question?.prompt, item.code?.source].filter(Boolean).join(' ').toLowerCase()
  return new Set(text.match(/[a-z0-9_$]+/g) ?? [])
}

export function similarity(a: Set<string>, b: Set<string>): number {
  if (!a.size || !b.size) return 0
  let shared = 0
  for (const token of a) if (b.has(token)) shared++
  return shared / (a.size + b.size - shared)
}

/** Items at or above this prompt similarity are treated as the same question. */
export const DUPLICATE_PROMPT_SIMILARITY = 0.65

/**
 * Relevance problems between a follow-up and the item it follows: a follow-up
 * must fit wherever its parent can be planned (same subjects, languages,
 * technologies and seniority, or wider).
 */
export function followUpProblems(parent: ResolvedInterviewItem, child: ResolvedInterviewItem): string[] {
  const problems: string[] = []
  const missing = (need: string[], have: string[]) => need.filter((value) => !have.includes(value))
  const subjects = missing(parent.subjects, child.subjects)
  if (subjects.length) problems.push(`follow-up lacks the parent's subjects ${subjects.join(', ')}`)
  const seniority = missing(parent.seniority, child.seniority)
  if (seniority.length) problems.push(`follow-up lacks the parent's seniority ${seniority.join(', ')}`)
  if (child.languages.length && (!parent.languages.length || missing(child.languages, parent.languages).length)) problems.push(`follow-up languages [${child.languages}] are not within the parent's [${parent.languages}]`)
  if (child.technologies.length && (!parent.technologies.length || missing(child.technologies, parent.technologies).length)) problems.push(`follow-up technologies [${child.technologies}] are not within the parent's [${parent.technologies}]`)
  return problems
}

/** Longest bounded factual answer, in words. Longer answers belong in discussion questions. */
export const FACTUAL_MAX_WORDS = 6

/** Problems in a factual item's answer key (docs/27 §3.2). */
export function factualProblems(answer: FactualAnswer): string[] {
  const problems: string[] = []
  const accepted = new Map<string, string>()
  for (const value of answer.accepted) {
    const normal = normalizeFactual(value, answer.match)
    if (!normal) problems.push(`accepted answer "${value}" is empty after normalization`)
    if (accepted.has(normal)) problems.push(`accepted answers "${accepted.get(normal)}" and "${value}" are the same after normalization`)
    accepted.set(normal, value)
    if (value.trim().split(/\s+/).length > FACTUAL_MAX_WORDS) problems.push(`accepted answer "${value}" is longer than ${FACTUAL_MAX_WORDS} words; make it a discussion question`)
  }
  for (const entry of answer.incorrect) {
    const normal = normalizeFactual(entry.value, answer.match)
    if (accepted.has(normal)) problems.push(`"${entry.value}" is listed as both accepted and incorrect`)
  }
  return problems
}

function conditionProblem(parent: ResolvedInterviewItem, when: string): string | undefined {
  if (when.startsWith('selected:')) {
    const optionId = when.slice('selected:'.length)
    const options = parent.question && 'options' in parent.question ? parent.question.options : []
    return options.some((option) => option.id === optionId) ? undefined : `selected:${optionId} is not an option of ${parent.id}`
  }
  if ((when === 'passed' || when === 'failed') && parent.format !== 'coding') return `${when} applies only to coding items`
  if ((when === 'correct' || when === 'incorrect') && parent.format === 'coding') return `use passed/failed for coding items`
  if (when === 'partial' && (parent.format === 'choice' || parent.format === 'factual')) return `${parent.format} answers are never partial`
  if ((when === 'correct' || when === 'incorrect' || when === 'partial') && parent.format === 'short-response') return 'discussion answers are ungraded; use answered'
  return undefined
}

/** Discussion questions (and design wrap-ups) need coaching and unique criterion ids. Retired items are exempt. */
export function coachingProblems(item: Pick<ResolvedInterviewItem, 'format' | 'retired' | 'keyPoints' | 'coaching' | 'wrapUp'>): string[] {
  if (item.retired) return []
  const target = item.format === 'short-response' ? { keyPoints: item.keyPoints ?? [], coaching: item.coaching } : item.format === 'design' && item.wrapUp ? item.wrapUp : undefined
  if (!target) return []
  const problems: string[] = []
  if (!target.coaching) problems.push(item.format === 'design' ? 'wrapUp has no coaching' : 'no coaching')
  const ids = target.keyPoints.map((point) => point.id)
  if (ids.some((entry) => !entry)) problems.push('every key point needs an id')
  const seen = new Set<string>()
  for (const entry of ids) if (entry) { if (seen.has(entry)) problems.push(`duplicate key point id ${entry}`); seen.add(entry) }
  return problems
}

export function runInterviewGate(): GateFinding[] {
  const findings: GateFinding[] = []
  let content
  try {
    content = getInterviewContent()
  } catch (cause) {
    return [error('interview', 'Interview content must parse', 'Fix the YAML reported by Zod', cause instanceof Error ? cause.message.slice(0, 1500) : String(cause))]
  }
  const { taxonomy, items, blueprints, problems } = content
  for (const problem of problems) findings.push(error(problem.id, 'Interview references must resolve', 'Point the ref or include at existing Knowledge or Learn content', problem.message))

  const categoryIds = new Set(loadCategories().map((category) => category.id))
  const sectionIds = new Set(listSections().map((section) => section.id))
  const subjects = new Set(taxonomy.subjects.map((subject) => subject.id))
  const languages = new Map(taxonomy.languages.map((language) => [language.id, language]))
  const technologies = new Set(taxonomy.technologies.map((technology) => technology.id))

  const consultationTopics = content.consultation.topics.map((topic) => topic.id)
  for (const topic of CONSULTATION_TOPICS) {
    if (!consultationTopics.includes(topic)) findings.push(error('consultation', 'The consultation covers every topic', 'Add the topic to consultation.yaml', topic))
  }
  if (new Set(consultationTopics).size !== consultationTopics.length) findings.push(error('consultation', 'Consultation topics appear once', 'Remove the duplicate topic'))

  for (const subject of taxonomy.subjects) {
    for (const category of subject.categories) if (!categoryIds.has(category)) findings.push(error(subject.id, 'Subject categories must exist', 'Use a categories.yaml id', category))
    for (const section of subject.learnSections) if (!sectionIds.has(section)) findings.push(error(subject.id, 'Recommended Learn sections must exist', 'Use an existing section id', section))
    for (const set of subject.knowledgeSets) if (!getQuizSet(set)) findings.push(error(subject.id, 'Recommended Knowledge sets must exist', 'Use an existing quiz set id', set))
  }

  for (const item of items.values()) {
    if (item.source === 'authored') {
      if (!item.id.startsWith('iq-')) findings.push(error(item.id, 'Authored interview item ids start with iq-', 'Rename the item', 'keeps them distinct from Learn and Knowledge ids and legacy /interview/:id links'))
      if (getChallenge(item.id)) findings.push(error(item.id, 'Interview ids must not collide with Learn challenge ids', 'Rename the item'))
    }
    if ((RESERVED_INTERVIEW_SEGMENTS as readonly string[]).includes(item.id)) findings.push(error(item.id, 'Interview ids must not use reserved route words', 'Rename the item'))
    for (const subject of item.subjects) if (!subjects.has(subject)) findings.push(error(item.id, 'Item subjects must exist in taxonomy.yaml', 'Add the subject or fix the tag', subject))
    for (const language of item.languages) if (!languages.has(language)) findings.push(error(item.id, 'Item languages must exist in taxonomy.yaml', 'Fix the tag', language))
    for (const technology of item.technologies) if (!technologies.has(technology)) findings.push(error(item.id, 'Item technologies must exist in taxonomy.yaml', 'Fix the tag', technology))
    if (item.format === 'coding' && !item.languages.some((language) => languages.get(language)?.executable)) {
      findings.push(error(item.id, 'Coding items need an executable language', 'Only JavaScript and TypeScript run today; make it a choice or short-response item'))
    }
    if (item.source === 'learn' && item.challengeId) {
      const language = getChallenge(item.challengeId)?.language ?? 'javascript'
      if (!item.languages.includes(language)) {
        findings.push(error(item.id, 'Live coding items are tagged with their challenge language', `Add languages: [${language}] to the include`, `the challenge is written in ${language}`))
      }
    }
    const questions = [item.question, ...(item.stages ?? []).map((stage) => stage.question)].filter(Boolean) as InterviewQuestion[]
    for (const question of questions) for (const problem of questionKeyProblems(question)) findings.push(error(item.id, 'Question answer keys must be consistent', 'Fix the options or answer', problem))
    if (item.factual) for (const problem of factualProblems(item.factual)) findings.push(error(item.id, 'Factual answers must be bounded and unambiguous', 'Fix accepted:/incorrect: or make it a discussion question', problem))
    if (item.format === 'factual' && !item.explanation?.trim()) findings.push(error(item.id, 'Factual items explain their answer', 'Add explanation:'))
    for (const problem of coachingProblems(item)) findings.push(error(item.id, 'Discussion questions carry authored coaching and stable criteria', 'Add coaching: and keyPoint ids (docs/27 §4)', problem))
    for (const followUp of item.followUps) {
      const problem = conditionProblem(item, followUp.when)
      if (problem) findings.push(error(item.id, 'Follow-up conditions must fit the item format', 'Fix the when: condition', problem))
      const child = items.get(followUp.itemId)
      if (child) for (const relevance of followUpProblems(item, child)) findings.push(error(child.id, 'Follow-ups must fit wherever their parent is asked', 'Align the follow-up tags with its parent', relevance))
    }
    if (item.code && !(NEUTRAL_CODE_LANGUAGES as readonly string[]).includes(item.code.language) && !item.languages.includes(snippetLanguage(item.code.language))) {
      findings.push(error(item.id, 'A code snippet ties an item to its language', `Add languages: [${item.code.language}] or change the snippet`, `snippet is ${item.code.language}; item languages are [${item.languages}]`))
    }
    for (const technology of missingTechnologyTags(item)) {
      findings.push(error(item.id, 'Items showing framework or runtime code must carry that technology', `Add technologies: [${technology}]`, 'otherwise it can appear in interviews that are not about it'))
    }
    for (const technology of item.technologies) {
      const allowed = taxonomy.technologies.find((entry) => entry.id === technology)?.languages ?? []
      const stray = item.languages.filter((language) => allowed.length && !allowed.includes(language))
      if (stray.length) findings.push(error(item.id, 'Item languages must fit its technologies', 'Fix the language or technology tag', `${technology} is used with [${allowed}], not ${stray.join(', ')}`))
    }
    if (item.source === 'authored' && item.format !== 'coding' && item.hints.length === 0) {
      findings.push({ concern: 'pedagogical', severity: 'finding', file: FILE, itemId: item.id, requirement: 'Authored interview items should offer at least one hint', action: 'Add hints:' })
    }
  }

  // Near-identical prompts: two plannable items asking the same question.
  const plannable = [...items.values()].filter((item) => !item.retired && !item.followUpOf).sort((a, b) => a.id.localeCompare(b.id))
  const tokens = new Map(plannable.map((item) => [item.id, promptTokens(item)]))
  for (let i = 0; i < plannable.length; i++) {
    for (let j = i + 1; j < plannable.length; j++) {
      const a = plannable[i]!, b = plannable[j]!
      if (a.format !== b.format || a.format === 'coding') continue
      const score = similarity(tokens.get(a.id)!, tokens.get(b.id)!)
      if (score >= DUPLICATE_PROMPT_SIMILARITY) findings.push(error(b.id, 'Interview questions must not repeat each other', `Retire one of ${a.id} and ${b.id} (retired: true, or retire: in the include)`, `prompt similarity ${score.toFixed(2)}`))
    }
  }

  for (const blueprint of blueprints) {
    if (blueprints.filter((other) => other.id === blueprint.id).length > 1) findings.push(error(blueprint.id, 'Blueprint ids must be unique', 'Rename one blueprint'))
    for (const language of blueprint.scope.languages) if (!languages.has(language)) findings.push(error(blueprint.id, 'Scope languages must exist', 'Fix the language', language))
    for (const technology of blueprint.scope.technologies) if (!technologies.has(technology)) findings.push(error(blueprint.id, 'Scope technologies must exist', 'Fix the technology', technology))
    for (const section of blueprint.sections) {
      const outside = [...(section.select.languages ?? []).filter((language) => !blueprint.scope.languages.includes(language)), ...(section.select.technologies ?? []).filter((technology) => !blueprint.scope.technologies.includes(technology))]
      if (outside.length) findings.push(error(`${blueprint.id}/${section.id}`, 'Sections select within the interview scope', 'Add the tag to scope: or drop it from the section', outside.join(', ')))
    }
    for (const section of blueprint.sections) {
      for (const subject of section.select.subjects ?? []) if (!subjects.has(subject)) findings.push(error(`${blueprint.id}/${section.id}`, 'Section subjects must exist', 'Fix the subject', subject))
      for (const language of section.select.languages ?? []) if (!languages.has(language)) findings.push(error(`${blueprint.id}/${section.id}`, 'Section languages must exist', 'Fix the language', language))
      for (const technology of section.select.technologies ?? []) if (!technologies.has(technology)) findings.push(error(`${blueprint.id}/${section.id}`, 'Section technologies must exist', 'Fix the technology', technology))
    }
    for (const subject of blueprint.customSubjects ?? []) if (!subjects.has(subject)) findings.push(error(blueprint.id, 'Custom subjects must exist', 'Fix the subject', subject))
    // Coverage dry run: every advertised seniority and length must plan in full.
    const subjectSets = blueprint.customSubjects ? blueprint.customSubjects.map((subject) => [subject]) : [undefined]
    for (const seniority of blueprint.seniority as Seniority[]) {
      for (const length of LENGTHS) {
        for (const chosen of subjectSets) {
          for (const seed of GATE_SEEDS) try {
            const plan = planInterview({ blueprintId: blueprint.id, seniority, length, mode: 'mock', hints: true, seed, ...(chosen ? { subjects: chosen } : {}) })
            for (const step of plan.steps) {
              for (const itemId of [step.itemId, ...step.followUps.map((followUp) => followUp.itemId)]) {
                const planned = items.get(itemId)!
                if (!inScope(planned, blueprint.scope)) findings.push(error(blueprint.id, 'Planned items must fit the interview scope', 'Fix the item tags or the blueprint scope', `${itemId} [${planned.languages}/${planned.technologies}]`))
                if (chosen && !planned.subjects.some((subject) => chosen.includes(subject))) findings.push(error(blueprint.id, 'Custom interviews ask only about the chosen subjects', 'Fix the item subjects', `${itemId} for ${chosen[0]}`))
              }
            }
            for (const gap of plan.shortfall) {
              findings.push(error(blueprint.id, 'Blueprints must plan in full at every advertised seniority and length', 'Author more matching items or lower the section count', `${seniority}/${length}${chosen ? `/${chosen[0]}` : ''}: section ${gap.sectionId} is short by ${gap.missing}`))
            }
          } catch (cause) {
            findings.push(error(blueprint.id, 'Blueprints must plan at every advertised seniority and length', 'Author matching items', `${seniority}/${length}${chosen ? `/${chosen[0]}` : ''}: ${cause instanceof Error ? cause.message : String(cause)}`))
          }
        }
      }
    }
  }
  return findings
}
