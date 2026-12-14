import { readFileSync, readdirSync, existsSync } from 'fs'
import { join } from 'path'
import { load as parseYaml } from 'js-yaml'
import {
  InterviewBankSchema,
  InterviewBlueprintSchema,
  InterviewConversationSchema,
  InterviewTaxonomySchema,
  type ChoiceKind,
  type FactualAnswer,
  type Coaching,
  type ConsultationContent,
  ConsultationContentSchema,
  type Clarifications,
  type FollowUpCondition,
  type InterviewBank,
  type InterviewBlueprint,
  type InterviewConversation,
  type InterviewFormat,
  type InterviewItem,
  type FollowUpItem,
  type InterviewQuestion,
  type InterviewTaxonomy,
  type KeyPoint,
  type Question,
  type Seniority,
} from '@code-trainer/content-schema'
import { CONTENT_ROOT } from '../contentPaths'
import { loadAllLeetCodeProblems } from '../loader'
import { getChallenge, getQuestionPrivate, getQuizSet } from '../queries'

export const INTERVIEW_CONTENT_DIR = 'interview'

/** One resolved, answer-bearing item. Server-side only; see projection.ts for the learner-safe view. */
export interface ResolvedInterviewItem {
  id: string
  revision: number
  format: InterviewFormat
  kind?: ChoiceKind
  source: 'authored' | 'knowledge' | 'learn'
  bankId: string
  subjects: string[]
  languages: string[]
  technologies: string[]
  seniority: Seniority[]
  estMinutes: number
  interviewer: string
  code?: { language: string; source: string }
  question?: InterviewQuestion
  challengeId?: string
  /** Factual items: authored answers and match rules (server-side only). */
  factual?: FactualAnswer
  explanation?: string
  keyPoints?: KeyPoint[]
  misconceptions?: Array<{ statement: string; correction: string }>
  modelAnswer?: string
  coaching?: Coaching
  stages?: Array<{ interviewer: string; question: InterviewQuestion }>
  wrapUp?: { interviewer: string; keyPoints: KeyPoint[]; modelAnswer: string; coaching?: Coaching }
  hints: string[]
  clarifications: Clarifications
  followUps: Array<{ when: FollowUpCondition; line?: string; itemId: string }>
  /** Set on follow-up items: the item they follow. Follow-ups are never planned on their own. */
  followUpOf?: string
  /** Kept so saved interviews still resolve; never planned. */
  retired?: boolean
}

export interface InterviewContent {
  taxonomy: InterviewTaxonomy
  conversation: InterviewConversation
  consultation: ConsultationContent
  banks: InterviewBank[]
  blueprints: InterviewBlueprint[]
  items: Map<string, ResolvedInterviewItem>
  /** Reference and resolution problems; the gate reports these. */
  problems: Array<{ id: string; message: string }>
}

function readYaml(relative: string): unknown {
  return parseYaml(readFileSync(join(CONTENT_ROOT, INTERVIEW_CONTENT_DIR, relative), 'utf-8'))
}

function yamlFiles(relativeDir: string): string[] {
  const dir = join(CONTENT_ROOT, INTERVIEW_CONTENT_DIR, relativeDir)
  if (!existsSync(dir)) return []
  return readdirSync(dir).filter((file) => file.endsWith('.yaml')).sort()
}

export function loadInterviewTaxonomy(): InterviewTaxonomy {
  return InterviewTaxonomySchema.parse(readYaml('taxonomy.yaml'))
}
export function loadInterviewConversation(): InterviewConversation {
  return InterviewConversationSchema.parse(readYaml('conversation.yaml'))
}
export function loadConsultationContent(): ConsultationContent {
  return ConsultationContentSchema.parse(readYaml('consultation.yaml'))
}
export function loadInterviewBanks(): InterviewBank[] {
  return yamlFiles('banks').map((file) => InterviewBankSchema.parse(readYaml(`banks/${file}`)))
}
export function loadInterviewBlueprints(): InterviewBlueprint[] {
  return yamlFiles('blueprints').map((file) => InterviewBlueprintSchema.parse(readYaml(`blueprints/${file}`)))
}

function stripQuestion(question: Question): InterviewQuestion {
  const { id: _id, revision: _revision, skills: _skills, code: _code, ...rest } = question
  return rest as InterviewQuestion
}

function kindForQuestion(question: Pick<Question, 'type'>): ChoiceKind {
  if (question.type === 'predict-output') return 'interpretation'
  if (question.type === 'identify-bug' || question.type === 'choose-better-implementation') return 'code-review'
  return 'concept'
}

/** Resolve banks into one item index, expanding includes and refs. */
export function resolveInterviewContent(): InterviewContent {
  const taxonomy = loadInterviewTaxonomy()
  const conversation = loadInterviewConversation()
  const consultation = loadConsultationContent()
  const banks = loadInterviewBanks()
  const blueprints = loadInterviewBlueprints()
  const items = new Map<string, ResolvedInterviewItem>()
  const problems: InterviewContent['problems'] = []

  const add = (item: ResolvedInterviewItem) => {
    if (items.has(item.id)) {
      problems.push({ id: item.id, message: `duplicate interview item id (also in bank ${items.get(item.id)!.bankId})` })
      return
    }
    items.set(item.id, item)
  }

  const resolveAuthored = (bank: InterviewBank, raw: InterviewItem | FollowUpItem, followUpOf?: string): ResolvedInterviewItem | undefined => {
    const base = {
      id: raw.id,
      revision: raw.revision,
      format: raw.format,
      source: 'authored' as const,
      bankId: bank.id,
      subjects: raw.subjects,
      languages: raw.languages,
      technologies: raw.technologies,
      seniority: raw.seniority,
      estMinutes: raw.estMinutes,
      hints: raw.hints,
      clarifications: raw.clarifications,
      followUps: [] as ResolvedInterviewItem['followUps'],
      ...(followUpOf ? { followUpOf } : {}),
      ...(raw.retired ? { retired: true } : {}),
    }
    if (raw.format === 'choice') {
      let question = raw.question
      // An authored item's own code wins; otherwise a referenced Knowledge question keeps its code.
      let code = raw.code
      if (raw.ref) {
        const found = getQuestionPrivate(raw.ref.slice('knowledge:'.length))
        if (!found) { problems.push({ id: raw.id, message: `unresolved reference ${raw.ref}` }); return undefined }
        question = stripQuestion(found.question)
        code ??= found.question.code
      }
      return { ...base, kind: raw.kind, interviewer: raw.interviewer ?? question!.prompt, ...(code ? { code } : {}), question: question! }
    }
    if (raw.format === 'factual') {
      return { ...base, interviewer: raw.interviewer, ...(raw.code ? { code: raw.code } : {}), factual: raw.answer, explanation: raw.explanation }
    }
    if (raw.format === 'coding') {
      const challengeId = raw.ref.slice('learn:'.length)
      const challenge = getChallenge(challengeId)
      if (!challenge) { problems.push({ id: raw.id, message: `unresolved reference ${raw.ref}` }); return undefined }
      if (challenge.checks.length === 0) problems.push({ id: raw.id, message: `${raw.ref} has no checks to evaluate` })
      return { ...base, interviewer: raw.interviewer, challengeId }
    }
    if (raw.format === 'short-response') {
      return { ...base, interviewer: raw.interviewer, ...(raw.code ? { code: raw.code } : {}), keyPoints: raw.keyPoints, misconceptions: raw.misconceptions, modelAnswer: raw.modelAnswer, ...(raw.coaching ? { coaching: raw.coaching } : {}) }
    }
    return { ...base, interviewer: raw.interviewer, stages: raw.stages, wrapUp: raw.wrapUp }
  }

  const leetcode = loadAllLeetCodeProblems()

  for (const bank of banks) {
    for (const raw of bank.items) {
      const item = resolveAuthored(bank, raw)
      if (!item) continue
      for (const followUp of raw.followUps) {
        const child = resolveAuthored(bank, followUp.item, raw.id)
        if (!child) continue
        add(child)
        item.followUps.push({ when: followUp.when, ...(followUp.line ? { line: followUp.line } : {}), itemId: child.id })
      }
      add(item)
    }

    for (const include of bank.includes) {
      const tags = { subjects: include.subjects, languages: include.languages, technologies: include.technologies, seniority: include.seniority }
      if (include.source === 'knowledge') {
        for (const quizSetId of include.quizSets) {
          const found = getQuestionPrivateSet(quizSetId)
          if (!found) { problems.push({ id: `${bank.id}:${quizSetId}`, message: `unknown Knowledge quiz set ${quizSetId}` }); continue }
          for (const question of found) {
            const retired = include.retire.includes(question.id)
            add({
              ...(retired ? { retired } : {}),
              id: `knowledge:${question.id}`, revision: question.revision, format: 'choice', kind: include.kind ?? kindForQuestion(question),
              source: 'knowledge', bankId: bank.id, ...tags, estMinutes: 1.5, interviewer: question.prompt,
              ...(question.code ? { code: question.code } : {}),
              question: stripQuestion(question), hints: [], clarifications: {}, followUps: [],
            })
          }
        }
      } else {
        const ids = new Set(include.challenges ?? [])
        if (include.patterns || include.difficulty) {
          for (const problem of leetcode) {
            if (include.patterns && !include.patterns.includes(problem.pattern ?? '')) continue
            if (include.difficulty && !include.difficulty.includes(problem.difficulty as 'easy')) continue
            ids.add(problem.challenge.id)
          }
        }
        for (const challengeId of [...ids].sort()) {
          const challenge = getChallenge(challengeId)
          if (!challenge) { problems.push({ id: `${bank.id}:${challengeId}`, message: `unknown Learn challenge ${challengeId}` }); continue }
          add({
            ...(include.retire.includes(challengeId) ? { retired: true } : {}),
            id: `learn:${challengeId}`, revision: challenge.revision ?? 1, format: 'coding', source: 'learn', bankId: bank.id, ...tags,
            estMinutes: include.estMinutes, interviewer: `Let's do some live coding: ${challenge.title}. The task is in the editor panel.`,
            challengeId, hints: [], clarifications: {}, followUps: [],
          })
        }
      }
    }
  }
  return { taxonomy, conversation, consultation, banks, blueprints, items, problems }
}

/** Resolve through the shared Knowledge cache so interview items always match Knowledge content. */
function getQuestionPrivateSet(quizSetId: string): Question[] | undefined {
  return getQuizSet(quizSetId)?.questions
}

let interviewCache: InterviewContent | null = null
export function getInterviewContent(): InterviewContent {
  if (!interviewCache) interviewCache = resolveInterviewContent()
  return interviewCache
}
export function resetInterviewContentCache() {
  interviewCache = null
}
export function getInterviewItem(id: string): ResolvedInterviewItem | undefined {
  return getInterviewContent().items.get(id)
}
export function getInterviewBlueprint(id: string): InterviewBlueprint | undefined {
  return getInterviewContent().blueprints.find((blueprint) => blueprint.id === id)
}
