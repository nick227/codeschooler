import type { InterviewQuestion } from '@code-trainer/content-schema'
import { getChallenge } from '../queries'
import { toInterviewSafeChallenge, type InterviewSafeChallenge } from '../challengeProjection'
import { getInterviewBlueprint, getInterviewContent, type ResolvedInterviewItem } from './content'
import { seededRandom, shuffle, type InterviewPlan } from './planner'
import { PERSONAL_SECTION_ID, resolvePlanItem } from './personal'

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, Extract<keyof T, K>> : never
export type PublicInterviewQuestion = DistributiveOmit<InterviewQuestion, 'answer'>

/**
 * Learner-safe interview item: no answers, explanations, key points, model answers,
 * hints, or Learn study references (ADR 0002).
 */
export interface PublicInterviewItem {
  id: string
  revision: number
  format: ResolvedInterviewItem['format']
  kind?: ResolvedInterviewItem['kind']
  subjects: string[]
  estMinutes: number
  interviewer: string
  code?: { language: string; source: string }
  question?: PublicInterviewQuestion
  challenge?: InterviewSafeChallenge
  stages?: Array<{ interviewer: string; question: PublicInterviewQuestion }>
  wrapUp?: { interviewer: string }
  clarifications: { clarify: string; example: string; constraints: string }
  hintCount: number
}

export interface PublicInterviewStep {
  index: number
  sectionId: string
  item: PublicInterviewItem
  followUps: Array<{ when: string; line: string; item: PublicInterviewItem }>
}

export interface InterviewScript {
  plan: InterviewPlan
  blueprint: { id: string; revision: number; title: string; interviewer: { name: string; title: string }; intro: string[]; outro: string[] }
  sections: Array<{ id: string; title: string; intro?: string }>
  conversation: {
    acknowledgements: { mock: string[]; correct: string[]; partial: string[]; incorrect: string[]; skipped: string[] }
    repeatPrefix: string
    noMoreHints: string
    hintsOff: string
  }
  steps: PublicInterviewStep[]
}

/**
 * Authors usually write the correct option first, so the projection shuffles
 * options, ordering items and matching choices. The order is seeded by the
 * plan and item, so the room and the review always agree, and Judgment is
 * unaffected because answers are option ids.
 */
function publicQuestion(question: InterviewQuestion, seed: string | undefined): PublicInterviewQuestion {
  const { answer, ...rest } = question
  if (seed === undefined) return rest
  const random = seededRandom(seed)
  const mixed = { ...rest } as PublicInterviewQuestion & { options?: Array<{ id: string }>; items?: Array<{ id: string }>; right?: Array<{ id: string }> }
  if (mixed.options && question.type !== 'true-false') mixed.options = shuffle(mixed.options, random)
  if (mixed.right) mixed.right = shuffle(mixed.right, random)
  if (mixed.items) {
    const solved = 'orderedItemIds' in answer ? answer.orderedItemIds : []
    let order = shuffle(mixed.items, random)
    // Never start an ordering question already solved.
    if (order.length > 1 && order.every((entry, index) => entry.id === solved[index])) order = [...order.slice(1), order[0]!]
    mixed.items = order
  }
  return mixed
}

export function hintsFor(item: ResolvedInterviewItem): string[] {
  if (item.hints.length > 0) return item.hints
  if (item.challengeId) return [...(getChallenge(item.challengeId)?.hints ?? [])].sort((a, b) => a.level - b.level).map((hint) => hint.message) ?? []
  return []
}

/** `seed` (normally the plan seed) shuffles answer options; omit it to keep authored order. */
export function toPublicInterviewItem(item: ResolvedInterviewItem, seed?: string): PublicInterviewItem {
  const questionSeed = (suffix: string) => (seed === undefined ? undefined : `${seed}:${item.id}:${suffix}`)
  const defaults = getInterviewContent().conversation.clarifications[item.format]
  const challenge = item.challengeId ? getChallenge(item.challengeId) : undefined
  const publicChallenge = challenge ? toInterviewSafeChallenge(challenge) : undefined
  return {
    id: item.id,
    revision: item.revision,
    format: item.format,
    ...(item.kind ? { kind: item.kind } : {}),
    subjects: item.subjects,
    estMinutes: item.estMinutes,
    interviewer: item.interviewer,
    ...(item.code ? { code: item.code } : {}),
    ...(item.question ? { question: publicQuestion(item.question, questionSeed('question')) } : {}),
    ...(publicChallenge ? { challenge: publicChallenge } : {}),
    ...(item.stages ? { stages: item.stages.map((stage, index) => ({ interviewer: stage.interviewer, question: publicQuestion(stage.question, questionSeed(`stage-${index}`)) })) } : {}),
    ...(item.wrapUp ? { wrapUp: { interviewer: item.wrapUp.interviewer } } : {}),
    clarifications: {
      clarify: item.clarifications.clarify ?? defaults.clarify,
      example: item.clarifications.example ?? defaults.example,
      constraints: item.clarifications.constraints ?? defaults.constraints,
    },
    hintCount: hintsFor(item).length,
  }
}

/** Learner-safe script for a plan: what the browser orchestrator needs to run the conversation. */
export function buildInterviewScript(plan: InterviewPlan): InterviewScript {
  const blueprint = getInterviewBlueprint(plan.blueprintId)
  if (!blueprint) throw new Error(`Unknown interview ${plan.blueprintId}`)
  const { conversation } = getInterviewContent()
  const item = (id: string) => {
    const found = resolvePlanItem(plan, id)
    if (!found) throw new Error(`Unknown interview item ${id}`)
    return toPublicInterviewItem(found, plan.seed)
  }
  return {
    plan,
    blueprint: { id: blueprint.id, revision: blueprint.revision, title: blueprint.title, interviewer: blueprint.interviewer, intro: blueprint.intro, outro: blueprint.outro },
    sections: [
      ...(plan.personal ? [{ id: PERSONAL_SECTION_ID, title: conversation.experience.sectionTitle, intro: plan.personal.intro }] : []),
      ...blueprint.sections.map((section) => ({ id: section.id, title: section.title, ...(section.intro ? { intro: section.intro } : {}) })),
    ],
    conversation: {
      acknowledgements: conversation.acknowledgements,
      repeatPrefix: conversation.repeatPrefix,
      noMoreHints: conversation.noMoreHints,
      hintsOff: conversation.hintsOff,
    },
    steps: plan.steps.map((step) => ({
      index: step.index,
      sectionId: step.sectionId,
      item: item(step.itemId),
      followUps: step.followUps.map((followUp) => ({ when: followUp.when, line: followUp.line ?? conversation.followUpDefault, item: item(followUp.itemId) })),
    })),
  }
}
