import type { InterviewQuestion, InterviewLength, Seniority } from '@code-trainer/content-schema'
import type { GateFinding } from '../gateFindings'
import { loadCategories } from '../loader'
import { getChallenge, getQuizSet, listSections } from '../queries'
import { getInterviewContent, type ResolvedInterviewItem } from './content'
import { planInterview } from './planner'

const FILE = 'content/interview'
/** Route words under /interview/ that item ids may never shadow. */
export const RESERVED_INTERVIEW_SEGMENTS = ['setup', 'room', 'review', 'history', 'local'] as const
const LENGTHS: InterviewLength[] = ['short', 'standard', 'long']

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

function conditionProblem(parent: ResolvedInterviewItem, when: string): string | undefined {
  if (when.startsWith('selected:')) {
    const optionId = when.slice('selected:'.length)
    const options = parent.question && 'options' in parent.question ? parent.question.options : []
    return options.some((option) => option.id === optionId) ? undefined : `selected:${optionId} is not an option of ${parent.id}`
  }
  if ((when === 'passed' || when === 'failed') && parent.format !== 'coding') return `${when} applies only to coding items`
  if ((when === 'correct' || when === 'incorrect') && parent.format === 'coding') return `use passed/failed for coding items`
  if (when === 'partial' && parent.format === 'choice') return 'choice answers are never partial'
  return undefined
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
      findings.push(error(item.id, 'Coding items need an executable language', 'Only JavaScript runs today; make it a choice or short-response item'))
    }
    const questions = [item.question, ...(item.stages ?? []).map((stage) => stage.question)].filter(Boolean) as InterviewQuestion[]
    for (const question of questions) for (const problem of questionKeyProblems(question)) findings.push(error(item.id, 'Question answer keys must be consistent', 'Fix the options or answer', problem))
    for (const followUp of item.followUps) {
      const problem = conditionProblem(item, followUp.when)
      if (problem) findings.push(error(item.id, 'Follow-up conditions must fit the item format', 'Fix the when: condition', problem))
    }
    if (item.source === 'authored' && item.format !== 'coding' && item.hints.length === 0) {
      findings.push({ concern: 'pedagogical', severity: 'finding', file: FILE, itemId: item.id, requirement: 'Authored interview items should offer at least one hint', action: 'Add hints:' })
    }
  }

  for (const blueprint of blueprints) {
    if (blueprints.filter((other) => other.id === blueprint.id).length > 1) findings.push(error(blueprint.id, 'Blueprint ids must be unique', 'Rename one blueprint'))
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
          try {
            const plan = planInterview({ blueprintId: blueprint.id, seniority, length, mode: 'mock', hints: true, seed: 'gate', ...(chosen ? { subjects: chosen } : {}) })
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
