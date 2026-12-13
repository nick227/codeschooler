import type { InterviewQuestion } from '@code-trainer/content-schema'
import { getChallenge } from '../queries'
import { toLearnerSafeChallenge, type LearnerSafeChallenge } from '../challengeProjection'
import { getInterviewBlueprint, getInterviewContent, getInterviewItem, type ResolvedInterviewItem } from './content'
import type { InterviewPlan } from './planner'

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, Extract<keyof T, K>> : never
export type PublicInterviewQuestion = DistributiveOmit<InterviewQuestion, 'answer'>

/** Learner-safe interview item: no answers, explanations, key points, model answers or hints (ADR 0002). */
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
  challenge?: LearnerSafeChallenge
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

function publicQuestion(question: InterviewQuestion): PublicInterviewQuestion {
  const { answer: _answer, ...rest } = question
  return rest
}

export function hintsFor(item: ResolvedInterviewItem): string[] {
  if (item.hints.length > 0) return item.hints
  if (item.challengeId) return [...(getChallenge(item.challengeId)?.hints ?? [])].sort((a, b) => a.level - b.level).map((hint) => hint.message) ?? []
  return []
}

export function toPublicInterviewItem(item: ResolvedInterviewItem): PublicInterviewItem {
  const defaults = getInterviewContent().conversation.clarifications[item.format]
  const challenge = item.challengeId ? getChallenge(item.challengeId) : undefined
  return {
    id: item.id,
    revision: item.revision,
    format: item.format,
    ...(item.kind ? { kind: item.kind } : {}),
    subjects: item.subjects,
    estMinutes: item.estMinutes,
    interviewer: item.interviewer,
    ...(item.code ? { code: item.code } : {}),
    ...(item.question ? { question: publicQuestion(item.question) } : {}),
    ...(challenge ? { challenge: toLearnerSafeChallenge(challenge) } : {}),
    ...(item.stages ? { stages: item.stages.map((stage) => ({ interviewer: stage.interviewer, question: publicQuestion(stage.question) })) } : {}),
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
    const found = getInterviewItem(id)
    if (!found) throw new Error(`Unknown interview item ${id}`)
    return toPublicInterviewItem(found)
  }
  return {
    plan,
    blueprint: { id: blueprint.id, revision: blueprint.revision, title: blueprint.title, interviewer: blueprint.interviewer, intro: blueprint.intro, outro: blueprint.outro },
    sections: blueprint.sections.map((section) => ({ id: section.id, title: section.title, ...(section.intro ? { intro: section.intro } : {}) })),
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
