/**
 * Résumé-informed interviews (docs/27 §8). Personalized questions come from
 * the candidate's stored analysis and live only in the plan's snapshot, so
 * they never enter the shared banks and a replaced résumé never changes a
 * saved interview. Everything else about them (coaching, criteria, hints)
 * is authored in conversation.yaml.
 */
import type { InterviewLength } from '@code-trainer/content-schema'
import { getInterviewBlueprint, getInterviewContent, getInterviewItem, type ResolvedInterviewItem } from './content'
import { inScope, type InterviewOptions, type InterviewPlan } from './planner'

export const PERSONAL_ITEM_PREFIX = 'rq-'
export const PERSONAL_SECTION_ID = 'your-experience'
const COUNT: Record<InterviewLength, number> = { short: 1, standard: 2, long: 3 }

export interface PersonalQuestion { id: string; text: string; evidence: string }
export interface PersonalSnapshot {
  resumeVersion: number
  /** The interviewer's opening for the section, built from a documented fact. */
  intro: string
  questions: PersonalQuestion[]
  /** Set when the résumé was deleted: the text above has been replaced. */
  removed?: boolean
}

export interface PersonalCandidate {
  text: string
  evidence: string
  languages: string[]
  technologies: string[]
  subjects: string[]
}

export const isPersonalItemId = (id: string) => id.startsWith(PERSONAL_ITEM_PREFIX)

/**
 * Picks up to 1, 2 or 3 questions with the same relevance rule as content:
 * language and technology tags must fit the interview's scope, and a custom
 * interview's chosen subjects must match when the question has subjects.
 */
export function selectPersonalQuestions(options: InterviewOptions, candidates: PersonalCandidate[]): PersonalQuestion[] {
  const blueprint = getInterviewBlueprint(options.blueprintId)
  if (!blueprint) return []
  const chosen = options.subjects ?? []
  return candidates
    .filter((candidate) => inScope(candidate, blueprint.scope))
    .filter((candidate) => !chosen.length || !candidate.subjects.length || candidate.subjects.some((subject) => chosen.includes(subject)))
    .slice(0, COUNT[options.length])
    .map((candidate, index) => ({ id: `${PERSONAL_ITEM_PREFIX}${index + 1}`, text: candidate.text, evidence: candidate.evidence }))
}

export function personalIntro(experience?: string): string {
  const template = getInterviewContent().conversation.experience
  return experience ? template.intro.replace('{experience}', experience.replace(/[.\s]+$/, '') + '.') : template.introGeneric
}

/** Prepends a "Your experience" section to an ordinary plan. The rest of the plan is unchanged. */
export function personalizePlan(plan: InterviewPlan, snapshot: PersonalSnapshot): InterviewPlan {
  if (!snapshot.questions.length) return plan
  const personal = snapshot.questions.map((question, index) => ({ index, sectionId: PERSONAL_SECTION_ID, itemId: question.id, itemRevision: 1, followUps: [] }))
  const rest = plan.steps.map((step, index) => ({ ...step, index: personal.length + index }))
  return { ...plan, options: { ...plan.options, personalize: true }, personal: snapshot, steps: [...personal, ...rest] }
}

function personalItem(question: PersonalQuestion): ResolvedInterviewItem {
  const template = getInterviewContent().conversation.experience
  return {
    id: question.id,
    revision: 1,
    format: 'short-response',
    source: 'authored',
    bankId: 'personal',
    subjects: ['behavioral'],
    languages: [],
    technologies: [],
    seniority: ['junior', 'mid', 'senior', 'staff'],
    estMinutes: 3,
    interviewer: question.text,
    keyPoints: template.keyPoints,
    misconceptions: [],
    modelAnswer: template.modelAnswer,
    coaching: template.coaching,
    hints: template.hints,
    clarifications: {},
    followUps: [],
    retired: false,
  } as ResolvedInterviewItem
}

/** Resolves an item for a plan: personalized questions from its snapshot, everything else from content. */
export function resolvePlanItem(plan: Pick<InterviewPlan, 'personal'>, id: string): ResolvedInterviewItem | undefined {
  if (isPersonalItemId(id)) {
    const question = plan.personal?.questions.find((entry) => entry.id === id)
    return question ? personalItem(question) : undefined
  }
  return getInterviewItem(id)
}

/** The snapshot after the résumé is deleted: answers stay, personalized text does not. */
export function redactSnapshot(snapshot: PersonalSnapshot): PersonalSnapshot {
  const removed = getInterviewContent().conversation.experience.removed
  return { resumeVersion: snapshot.resumeVersion, intro: removed, removed: true, questions: snapshot.questions.map((question) => ({ id: question.id, text: removed, evidence: '' })) }
}
