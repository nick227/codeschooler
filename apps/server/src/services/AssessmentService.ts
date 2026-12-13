/**
 * Personalized post-interview assessment (docs/27 §7, A08).
 *
 * One explicit request per completed interview, from a signed-in candidate
 * with interview consent. The deterministic review never depends on it. The
 * result is stored once per session and evidence version, and reopening it
 * costs nothing. Findings refer to criterion ids and taxonomy subjects; this
 * service joins them with the authored criteria and Learn/Knowledge links.
 */
import { db } from '@code-trainer/db'
import { getChallenge, getInterviewBlueprint, getInterviewContent, isPersonalItemId, resolvePlanItem, type InterviewPlan } from '@code-trainer/learning-engine'
import { aiGateway, evidenceKey, type AiGateway } from '../ai'
import { ASSESSMENT_INSTRUCTIONS, ASSESSMENT_JSON_SCHEMA, validateAssessment, type Assessment, type AssessmentEvidence } from '../ai/assessment'
import { registerMockScript } from '../ai/providers/mock'
import { subjectLinks } from './InterviewService'

const MAX_ANSWER = 3_000
const MAX_SOURCE = 6_000

type Links = ReturnType<typeof subjectLinks>
export interface AssessmentView {
  createdAt: string
  demo: boolean
  answers: Array<{
    itemId: string
    question: string
    strengths: Array<{ criterion: string; quote: string; note: string }>
    gaps: Array<{ criterion: string; note: string }>
    misconceptions: Array<{ quote: string; correction: string }>
    suggestions: string[]
    alternatives: string[]
  }>
  code: Array<{ itemId: string; task: string; comments: Array<{ aspect: 'approach' | 'edge-cases' | 'readability'; note: string }> }>
  overall: Assessment['overall']
  nextSteps: Array<Links & { reason: string }>
}

export interface AssessmentState {
  available: boolean
  consent: boolean
  usedToday: number
  dailyQuota: number
  usedThisMonth: number
  monthlyQuota: number
  remaining: number
  limitedBy: 'day' | 'month' | null
  /** Why the assessment can't run for this interview, if it can't. */
  ineligible: 'not-completed' | 'nothing-to-assess' | null
  /** Whether résumé findings would be included (résumé-informed interview, résumé consent, résumé not deleted). */
  includesResume: boolean
  assessment: AssessmentView | null
}

const httpError = (statusCode: number, message: string, code: string) => Object.assign(new Error(message), { statusCode, code })

export class AssessmentService {
  constructor(private readonly gateway: () => AiGateway = aiGateway) {}

  private async session(userId: string, sessionId: string) {
    const session = await db.interviewSession.findFirst({ where: { id: sessionId, userId }, include: { responses: true } })
    if (!session) throw httpError(404, 'Interview not found', 'not-found')
    return session
  }

  /** Evidence from recorded answers and results only. Nothing is re-judged. */
  private evidence(session: Awaited<ReturnType<AssessmentService['session']>>, consents: string[]) {
    const plan = session.plan as unknown as InterviewPlan
    const blueprint = getInterviewBlueprint(plan.blueprintId)
    const { taxonomy } = getInterviewContent()
    const evidence: AssessmentEvidence & { sessionId: string } = {
      sessionId: session.id,
      role: blueprint?.title ?? plan.blueprintId,
      seniority: plan.options.seniority,
      mode: plan.options.mode,
      discussion: [],
      coding: [],
      objective: [],
      subjects: taxonomy.subjects.map((subject) => subject.id),
    }
    // Insertion order follows the interview, so the feedback reads in the same order.
    const questions = new Map<string, string>(plan.steps.map((step) => [step.itemId, step.itemId]))
    // Résumé-derived questions are sent only with résumé consent too.
    const includesResume = Boolean(plan.personal && !plan.personal.removed && consents.includes('resume'))
    for (const response of [...session.responses].sort((a, b) => a.itemId.localeCompare(b.itemId))) {
      if (response.skipped) continue
      const item = resolvePlanItem(plan, response.itemId)
      if (!item || (isPersonalItemId(item.id) && !includesResume)) continue
      const answer = response.answer as { text?: string; source?: string }
      if (item.format === 'short-response' && answer.text?.trim()) {
        questions.set(item.id, item.interviewer)
        evidence.discussion.push({
          itemId: item.id,
          question: item.interviewer,
          answer: answer.text.slice(0, MAX_ANSWER),
          criteria: (item.keyPoints ?? []).map((point, index) => ({ id: point.id ?? `k${index + 1}`, point: point.point })),
        })
      } else if (item.format === 'coding' && answer.source?.trim()) {
        const challenge = item.challengeId ? getChallenge(item.challengeId) : undefined
        const results = (response.detail as { checkResults?: boolean[] } | null)?.checkResults ?? []
        questions.set(item.id, challenge?.title ?? item.interviewer)
        evidence.coding.push({
          itemId: item.id,
          task: challenge?.instruction ?? item.interviewer,
          source: answer.source.slice(0, MAX_SOURCE),
          checks: (challenge?.checks ?? []).map((check, index) => ({ label: check.label ?? `Check ${index + 1}`, passed: results[index] === true })),
        })
      } else {
        evidence.objective.push({ itemId: item.id, ...(item.subjects[0] ? { subjectId: item.subjects[0] } : {}), result: response.result })
      }
    }
    if (includesResume) evidence.resume = { summary: plan.personal!.questions.map((question) => question.evidence).filter(Boolean) }
    return { evidence, questions, includesResume }
  }

  private view(value: Assessment, createdAt: Date, demo: boolean, evidence: AssessmentEvidence, questions: Map<string, string>, alreadyRecommended: Set<string> = new Set()): AssessmentView {
    const ids = [...questions.keys()]
    const order = (id: string) => (ids.indexOf(id) + ids.length + 1) % (ids.length + 1)
    const criteria = new Map(evidence.discussion.map((entry) => [entry.itemId, new Map(entry.criteria.map((criterion) => [criterion.id, criterion.point]))]))
    return {
      createdAt: createdAt.toISOString(),
      demo,
      answers: [...value.answers].sort((a, b) => order(a.itemId) - order(b.itemId)).map((answer) => ({
        itemId: answer.itemId,
        question: questions.get(answer.itemId) ?? answer.itemId,
        strengths: answer.strengths.map((entry) => ({ criterion: criteria.get(answer.itemId)?.get(entry.criterionId) ?? entry.criterionId, quote: entry.quote, note: entry.note })),
        gaps: answer.gaps.map((entry) => ({ criterion: criteria.get(answer.itemId)?.get(entry.criterionId) ?? entry.criterionId, note: entry.note })),
        misconceptions: answer.misconceptions,
        suggestions: answer.suggestions,
        alternatives: answer.alternatives,
      })),
      code: value.code.map((entry) => ({ itemId: entry.itemId, task: questions.get(entry.itemId) ?? entry.itemId, comments: entry.comments })),
      overall: value.overall,
      // Subjects the deterministic review already recommends aren't repeated here.
      nextSteps: value.nextSteps.filter((step) => !alreadyRecommended.has(step.subjectId)).map((step) => ({ ...subjectLinks(step.subjectId), reason: step.reason })),
    }
  }

  async state(userId: string, sessionId: string): Promise<AssessmentState> {
    const session = await this.session(userId, sessionId)
    const gateway = this.gateway()
    const consents = await gateway.consents(userId)
    const { evidence, questions, includesResume } = this.evidence(session, consents)
    const cached = await gateway.cached<Assessment>('interview-assessment', userId, evidence)
    const demo = cached ? (await db.aiResult.findUnique({ where: { id: cached.resultId }, select: { model: true } }))?.model === 'mock' : false
    return {
      available: gateway.isAvailable('interview-assessment', userId),
      consent: consents.includes('interview'),
      ...await gateway.usage(userId, 'interview-assessment'),
      ineligible: session.status !== 'COMPLETED' ? 'not-completed' : evidence.discussion.length + evidence.coding.length === 0 ? 'nothing-to-assess' : null,
      includesResume,
      assessment: cached ? this.view(cached.value, cached.createdAt, demo, evidence, questions, new Set(((session.summary as { recommendations?: Array<{ subjectId: string }> } | null)?.recommendations ?? []).map((entry) => entry.subjectId))) : null,
    }
  }

  /**
   * Deletes stored feedback for an interview: called when the interview is
   * deleted, and for résumé-informed interviews when the résumé is deleted
   * (docs/27 §7.4). Both consent variants are covered.
   */
  async forgetSession(userId: string, sessionId: string) {
    const session = await db.interviewSession.findFirst({ where: { id: sessionId, userId }, include: { responses: true } })
    if (!session) return
    const keys = [[], ['resume']].map((consents) => evidenceKey(this.evidence(session, consents).evidence))
    await this.gateway().forget(userId, ['interview-assessment'], keys)
  }

  async forgetResumeInformed(userId: string) {
    const sessions = await db.interviewSession.findMany({ where: { userId }, select: { id: true, plan: true } })
    for (const session of sessions) {
      const plan = session.plan as unknown as InterviewPlan
      if (plan.personal && !plan.personal.removed) await this.forgetSession(userId, session.id)
    }
  }

  /** The one explicit request. A repeat for the same evidence returns the stored result. */
  async assess(userId: string, sessionId: string): Promise<AssessmentState> {
    const session = await this.session(userId, sessionId)
    if (session.status !== 'COMPLETED') throw httpError(409, 'Finish the interview first.', 'not-completed')
    const { evidence } = this.evidence(session, await this.gateway().consents(userId))
    if (evidence.discussion.length + evidence.coding.length === 0) throw httpError(400, 'There are no written answers or code to give feedback on.', 'nothing-to-assess')
    const { sessionId: _sessionId, ...data } = evidence
    await this.gateway().run<Assessment>({
      feature: 'interview-assessment',
      userId,
      evidence,
      prompt: () => ({
        instructions: ASSESSMENT_INSTRUCTIONS,
        input: 'Give personalized feedback on this practice interview. Return JSON matching the schema.',
        data,
        schemaName: 'interview_assessment',
        schema: ASSESSMENT_JSON_SCHEMA,
      }),
      validate: (output) => {
        const result = validateAssessment(output, evidence)
        return result.ok ? { ok: true, value: result.value } : result
      },
    })
    return this.state(userId, sessionId)
  }
}

/**
 * Scripted stand-in for the model: grounded in the evidence, so validation
 * passes and the whole flow is tested without paid calls.
 */
registerMockScript('interview-assessment', (data) => {
  const evidence = data as AssessmentEvidence
  const firstWords = (text: string) => text.split(/\s+/).slice(0, 6).join(' ')
  return {
    answers: evidence.discussion.map((entry) => ({
      itemId: entry.itemId,
      strengths: entry.criteria[0] ? [{ criterionId: entry.criteria[0].id, quote: firstWords(entry.answer), note: 'You opened with a concrete point instead of a definition.' }] : [],
      gaps: entry.criteria.length > 1 ? [{ criterionId: entry.criteria.at(-1)!.id, note: 'This part of the question was not addressed in your answer.' }] : [],
      misconceptions: [],
      suggestions: ['Add one specific example from your own work to support the main point.'],
      alternatives: [],
    })),
    code: evidence.coding.map((entry) => ({ itemId: entry.itemId, comments: [{ aspect: 'readability', note: 'Naming the intermediate values would make the steps easier to follow.' }] })),
    overall: {
      communication: evidence.discussion.length ? ['Your answers were direct; leading with the conclusion would make them easier to follow.'] : [],
      technical: evidence.coding.length ? ['Talk through edge cases before you start typing.'] : [],
      experience: evidence.resume ? ['You could connect more answers to the projects on your résumé.'] : [],
    },
    nextSteps: evidence.objective.filter((entry) => entry.result === 'incorrect' && entry.subjectId).slice(0, 2).map((entry) => ({ subjectId: entry.subjectId!, reason: 'You missed a question on this subject.' })),
  }
})

export const assessments = new AssessmentService()
