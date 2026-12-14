import type { Coaching } from '@code-trainer/content-schema'
import { randomBytes } from 'node:crypto'
import { db, Prisma } from '@code-trainer/db'
import { correctAnswerLabels, keyPointCoverage, matchFactualAnswer, matchQuestionAnswer } from '@code-trainer/evaluators'
import {
  buildInterviewScript,
  getChallenge,
  getInterviewBlueprint,
  getInterviewContent,
  getInterviewItem,
  getQuizSet,
  hintsFor,
  isPersonalItemId,
  personalIntro,
  personalizePlan,
  PERSONAL_SECTION_ID,
  resolvePlanItem,
  selectPersonalQuestions,
  InterviewPlanError,
  listTracks,
  planInterview,
  planItemIds,
  resolveLearnLocation,
  toPublicInterviewItem,
  validateOptions,
  type InterviewOptions,
  type InterviewPlan,
  type ResolvedInterviewItem,
} from '@code-trainer/learning-engine'
import { AuthoritativeEvaluationService } from './AuthoritativeEvaluationService'
import { consultations } from '../resume/ConsultationService'

// Interview V2 Submission (docs/25 §4). Practice records only: nothing here
// writes Progress, XPEvent, Attempt, Draft, ProjectDraft, QuestionAttempt,
// LearningEvidence or MasteryRecord, so interviews never award XP, mastery or
// curriculum completion.

export interface InterviewAnswer {
  selected?: string[]
  source?: string
  text?: string
  inputMode?: 'text' | 'voice'
  edited?: boolean
  stageSelections?: string[][]
  /** Browser check results for anonymous coding answers; never trusted for signed-in sessions. */
  checks?: boolean[]
}
export interface InterviewResponseInput {
  itemId: string
  answer: InterviewAnswer
  hintsUsed: number
  durationMs: number
  skipped: boolean
}
export interface ConversationEntry { speaker: 'interviewer' | 'coach' | 'candidate' | 'event'; kind: string; text: string; itemId?: string; at: string }
/** `answered`: ungraded discussion answer. `unrecognized`: an unmatched factual answer, never marked wrong (docs/27 §3). */
export type InterviewResult = 'correct' | 'partial' | 'incorrect' | 'skipped' | 'answered' | 'unrecognized'
export interface InterviewCoaching {
  explanation?: string
  correctAnswer?: string[]
  feedback?: string
  /** `covered` only for older answers that were scored by key terms. */
  keyPoints?: Array<{ id?: string; point: string; covered?: boolean }>
  /** Authored coaching for discussion questions (docs/27 §4). */
  guidance?: Coaching
  misconceptions?: Array<{ statement: string; correction: string }>
  modelAnswer?: string
  stages?: Array<{ correct: boolean; correctAnswer: string[]; explanation: string }>
  checks?: Array<{ label: string; passed: boolean }>
  learnHref?: string
}
export interface InterviewEvaluation {
  itemId: string
  result: InterviewResult
  score: number
  evaluatedBy: 'deterministic' | 'authoritative' | 'browser' | 'keywords' | 'ungraded' | 'none'
  detail: { checksPassed?: number; checksTotal?: number; checkResults?: boolean[]; keyPointsCovered?: number; keyPointsTotal?: number; error?: string }
  coach?: InterviewCoaching
  duplicate?: boolean
}
export interface InterviewLocalInput {
  plan: InterviewPlan
  responses: InterviewResponseInput[]
  transcript: ConversationEntry[]
  completed: boolean
  startedAt?: string
  activeDurationMs?: number
}

const MAX_ACTIVE_DURATION_MS = 86_400_000
function clampActiveDuration(ms: number | undefined): number {
  if (ms === undefined || !Number.isFinite(ms)) return 0
  return Math.max(0, Math.min(MAX_ACTIVE_DURATION_MS, Math.round(ms)))
}

const MAX_TRANSCRIPT_BYTES = 256 * 1024
const notFound = () => ({ statusCode: 404, message: 'Interview session not found' })
const badRequest = (message: string) => ({ statusCode: 400, message })

/** Browser check results never reach storage: the server computed its own. */
function withoutClientChecks(answer: InterviewResponseInput["answer"]) {
  const { checks: _checks, ...rest } = answer
  return rest
}

function resultForScore(score: number): InterviewResult {
  if (score >= 0.999) return 'correct'
  if (score >= 0.34) return 'partial'
  return 'incorrect'
}

function requireItem(itemId: string, plan: Pick<InterviewPlan, 'personal'> = {}): ResolvedInterviewItem {
  const item = resolvePlanItem(plan, itemId)
  if (!item) throw { statusCode: 404, message: `Unknown interview item ${itemId}` }
  return item
}

function learnHref(challengeId: string): string | undefined {
  const location = resolveLearnLocation(challengeId)
  return location ? `/learn/${location.trackId}/${location.sectionId}/${location.challengeId ?? challengeId}` : undefined
}

function sectionHref(sectionId: string): string | undefined {
  const track = listTracks().find((candidate) => candidate.sectionIds.includes(sectionId))
  return track ? `/learn/${track.id}/${sectionId}` : undefined
}

/** A taxonomy subject with its authored Learn and Knowledge links. */
export function subjectLinks(subjectId: string) {
  const definition = getInterviewContent().taxonomy.subjects.find((candidate) => candidate.id === subjectId)
  return {
    subjectId,
    title: definition?.title ?? subjectId,
    learn: (definition?.learnSections ?? []).flatMap((sectionId) => {
      const href = sectionHref(sectionId)
      return href ? [{ title: sectionId.replace(/-/g, ' ').replace(/^./, (letter) => letter.toUpperCase()), href }] : []
    }).slice(0, 3),
    knowledge: (definition?.knowledgeSets ?? []).flatMap((quizSetId) => {
      const quiz = getQuizSet(quizSetId)
      return quiz ? [{ title: quiz.title, href: `/knowledge/quiz/${quiz.id}` }] : []
    }).slice(0, 3),
  }
}

function capTranscript(transcript: ConversationEntry[]): ConversationEntry[] {
  const json = JSON.stringify(transcript)
  if (Buffer.byteLength(json, 'utf8') <= MAX_TRANSCRIPT_BYTES) return transcript
  throw { statusCode: 413, message: 'Conversation record exceeds 256 KB' }
}

export class InterviewService {
  constructor(private readonly authority = new AuthoritativeEvaluationService()) {}

  // ── Catalog and planning ──────────────────────────────────────────────────

  catalog() {
    const { blueprints, taxonomy, items } = getInterviewContent()
    const titleFor = (type: string, id: string) => {
      const groups: Record<string, Array<{ id: string; title: string }>> = { role: taxonomy.roles, language: taxonomy.languages, technology: taxonomy.technologies, subject: taxonomy.subjects }
      return groups[type]?.find((entry) => entry.id === id)?.title ?? (type === 'custom' ? 'Custom interview' : id)
    }
    const subjectTitle = (id: string) => taxonomy.subjects.find((subject) => subject.id === id)?.title ?? id
    return {
      collections: blueprints.map((blueprint) => {
        const total = (length: 'short' | 'standard' | 'long') => blueprint.sections.reduce((sum, section) => sum + section.count[length], 0)
        const formats = [...new Set(blueprint.sections.flatMap((section) => section.select.formats ?? ['choice', 'coding', 'short-response', 'design']))]
        const minutes = (length: 'short' | 'standard' | 'long') => {
          const plan = planInterview({ blueprintId: blueprint.id, seniority: blueprint.seniority[Math.floor(blueprint.seniority.length / 2)]!, length, mode: 'mock', hints: true, seed: 'catalog' })
          return Math.round(plan.steps.reduce((sum, step) => sum + (items.get(step.itemId)?.estMinutes ?? 2), 0))
        }
        return {
          id: blueprint.id,
          revision: blueprint.revision,
          title: blueprint.title,
          summary: blueprint.summary,
          collectionType: blueprint.collection.type,
          collectionId: blueprint.collection.id,
          collectionTitle: titleFor(blueprint.collection.type, blueprint.collection.id),
          seniority: blueprint.seniority,
          questionCounts: { short: total('short'), standard: total('standard'), long: total('long') },
          minutes: { short: minutes('short'), standard: minutes('standard'), long: minutes('long') },
          formats,
          executable: formats.includes('coding'),
          interviewer: blueprint.interviewer,
          ...(blueprint.customSubjects ? { customSubjects: blueprint.customSubjects.map((id) => ({ id, title: subjectTitle(id) })) } : {}),
        }
      }),
    }
  }

  plan(options: InterviewOptions, recentItemIds: string[] = []) {
    try {
      const { shortfall: _shortfall, ...plan } = planInterview({ ...options, seed: randomBytes(9).toString('base64url'), recentItemIds })
      return plan
    } catch (error) {
      if (error instanceof InterviewPlanError) throw { statusCode: error.statusCode, message: error.message }
      throw error
    }
  }

  script(plan: InterviewPlan) {
    return buildInterviewScript(plan)
  }

  hint(itemId: string, level: number) {
    // Résumé questions share one authored hint ladder, so no plan is needed.
    const hints = isPersonalItemId(itemId) ? getInterviewContent().conversation.experience.hints : hintsFor(requireItem(itemId))
    if (hints.length === 0) return { hint: '', level: 0, remaining: 0 }
    const index = Math.min(level, hints.length) - 1
    return { hint: hints[index]!, level: index + 1, remaining: hints.length - index - 1 }
  }

  // ── Judgment ──────────────────────────────────────────────────────────────

  /**
   * Judgment for one response. `execution` decides who runs coding answers:
   * 'authoritative' (signed-in sessions and saving to an account) runs the
   * server's QuickJS authority; 'browser' (anonymous practice) records the
   * browser's check results and never executes code on the server, so the
   * public endpoints carry no execution cost (docs/25 §10).
   */
  async evaluate(input: InterviewResponseInput, coach: boolean, execution: 'authoritative' | 'browser', plan: Pick<InterviewPlan, 'personal'> = {}): Promise<InterviewEvaluation> {
    const item = requireItem(input.itemId, plan)
    const evaluation = await this.judge(item, input, execution)
    return coach ? { ...evaluation, coach: this.coachFor(item, input, evaluation) } : evaluation
  }

  private async judge(item: ResolvedInterviewItem, input: InterviewResponseInput, execution: 'authoritative' | 'browser'): Promise<InterviewEvaluation> {
    const base = { itemId: item.id }
    if (input.skipped) return { ...base, result: 'skipped', score: 0, evaluatedBy: 'none', detail: {} }
    const answer = input.answer
    if (item.format === 'choice') {
      const correct = matchQuestionAnswer(item.question!, answer.selected ?? [])
      return { ...base, result: correct ? 'correct' : 'incorrect', score: correct ? 1 : 0, evaluatedBy: 'deterministic', detail: {} }
    }
    if (item.format === 'factual') {
      const judged = matchFactualAnswer(answer.text ?? '', item.factual!)
      return { ...base, result: judged.outcome, score: judged.outcome === 'correct' ? 1 : 0, evaluatedBy: 'deterministic', detail: {} }
    }
    if (item.format === 'coding') {
      const challenge = getChallenge(item.challengeId!)
      if (!challenge) throw { statusCode: 404, message: `Unknown challenge ${item.challengeId}` }
      const total = Math.max(1, challenge.checks.length)
      if (execution === 'browser') {
        const reported = challenge.checks.map((_check, index) => answer.checks?.[index] === true)
        const passed = reported.filter(Boolean).length
        const complete = challenge.checks.length > 0 && passed === challenge.checks.length
        const score = complete ? 1 : passed / total
        return { ...base, result: complete ? 'correct' : resultForScore(Math.min(score, 0.99)), score, evaluatedBy: 'browser', detail: { checksPassed: passed, checksTotal: total, checkResults: reported } }
      }
      // Interviews don't gate on a prior Run, so pass the source as its own last successful run.
      const source = answer.source ?? ''
      const checked = await this.authority.check(source, challenge, source)
      const passed = checked.outcomes.filter((outcome) => outcome.passed).length
      const score = checked.complete ? 1 : passed / total
      return {
        ...base,
        result: checked.complete ? 'correct' : resultForScore(Math.min(score, 0.99)),
        score,
        evaluatedBy: 'authoritative',
        detail: { checksPassed: passed, checksTotal: total, checkResults: challenge.checks.map((_check, index) => checked.complete || (checked.outcomes[index]?.passed ?? false)), ...(checked.execution.error ? { error: checked.execution.error.message.slice(0, 300) } : {}) },
      }
    }
    // Discussion answers are ungraded: no keyword score (docs/27 §3.3).
    if (item.format === 'short-response') return { ...base, result: 'answered', score: 0, evaluatedBy: 'ungraded', detail: {} }
    // Design items score their objective stages only; the written wrap-up is ungraded.
    const stages = item.stages!.map((stage, index) => matchQuestionAnswer(stage.question, answer.stageSelections?.[index] ?? []))
    const score = stages.filter(Boolean).length / stages.length
    return { ...base, result: resultForScore(score), score, evaluatedBy: 'deterministic', detail: {} }
  }

  /** Coach material: authored explanations, model answers and key points (no AI). */
  coachFor(item: ResolvedInterviewItem, input: InterviewResponseInput, evaluation: InterviewEvaluation): InterviewCoaching {
    if (item.format === 'choice') {
      return { explanation: item.question!.answer.explanation, correctAnswer: correctAnswerLabels(item.question!) }
    }
    if (item.format === 'factual') {
      const judged = matchFactualAnswer(input.answer.text ?? '', item.factual!)
      return { explanation: item.explanation!, correctAnswer: [item.factual!.accepted[0]!], ...(judged.feedback ? { feedback: judged.feedback } : {}) }
    }
    if (item.format === 'coding') {
      const challenge = getChallenge(item.challengeId!)!
      const href = learnHref(challenge.id)
      return {
        explanation: evaluation.result === 'correct'
          ? 'Every check passed in the server sandbox.'
          : `${evaluation.detail.checksPassed ?? 0} of ${evaluation.detail.checksTotal ?? challenge.checks.length} checks passed.${evaluation.detail.error ? ` The program stopped with: ${evaluation.detail.error}` : ''}`,
        checks: challenge.checks.map((check, index) => ({ label: check.label ?? `Check ${index + 1}`, passed: evaluation.detail.checkResults?.[index] ?? false })),
        ...(href ? { learnHref: href } : {}),
      }
    }
    const text = input.answer.text ?? ''
    // Older answers were scored by key terms; keep showing what that score was based on.
    const legacy = evaluation.detail.keyPointsTotal !== undefined
    const points = (keyPoints: Array<{ id?: string; point: string; terms: string[] }>) => {
      const coverage = legacy ? keyPointCoverage(text, keyPoints) : []
      return keyPoints.map((keyPoint, index) => ({ ...(keyPoint.id ? { id: keyPoint.id } : {}), point: keyPoint.point, ...(legacy ? { covered: coverage[index] ?? false } : {}) }))
    }
    const guidance = (coaching?: Coaching) => (coaching ? { guidance: coaching } : {})
    if (item.format === 'short-response') {
      return {
        keyPoints: points(item.keyPoints!),
        misconceptions: item.misconceptions ?? [],
        modelAnswer: item.modelAnswer!,
        ...guidance(item.coaching),
      }
    }
    return {
      stages: item.stages!.map((stage, index) => ({
        correct: matchQuestionAnswer(stage.question, input.answer.stageSelections?.[index] ?? []),
        correctAnswer: correctAnswerLabels(stage.question),
        explanation: stage.question.answer.explanation,
      })),
      keyPoints: points(item.wrapUp!.keyPoints),
      modelAnswer: item.wrapUp!.modelAnswer,
      ...guidance(item.wrapUp!.coaching),
    }
  }

  // ── Summary and review ────────────────────────────────────────────────────

  summarize(plan: InterviewPlan, evaluations: Array<{ itemId: string; evaluation: InterviewEvaluation; hintsUsed: number }>) {
    const { taxonomy } = getInterviewContent()
    const counts = { correct: 0, partial: 0, incorrect: 0, skipped: 0, discussed: 0, unrecognized: 0 }
    const subjects = new Map<string, { answered: number; score: number }>()
    let hintsUsed = 0
    for (const { itemId, evaluation, hintsUsed: hints } of evaluations) {
      counts[evaluation.result === 'answered' ? 'discussed' : evaluation.result] += 1
      hintsUsed += hints
      const item = resolvePlanItem(plan, itemId)
      // Subject scores use objective results only: no discussion or unmatched factual answers.
      if (!item || item.format === 'short-response' || evaluation.result === 'answered' || evaluation.result === 'unrecognized') continue
      const subjectId = item.subjects[0]
      if (!subjectId) continue
      const entry = subjects.get(subjectId) ?? { answered: 0, score: 0 }
      entry.answered += 1
      entry.score += evaluation.score
      subjects.set(subjectId, entry)
    }
    const subjectResults = [...subjects.entries()].map(([subjectId, entry]) => ({
      subjectId,
      title: taxonomy.subjects.find((subject) => subject.id === subjectId)?.title ?? subjectId,
      answered: entry.answered,
      score: Math.round((entry.score / entry.answered) * 100) / 100,
    })).sort((a, b) => a.score - b.score || a.title.localeCompare(b.title))
    const recommendations = subjectResults.filter((subject) => subject.score < 0.75).slice(0, 4).map((subject) => subjectLinks(subject.subjectId))
    const total = plan.steps.length
    const answered = evaluations.filter(({ evaluation }) => evaluation.result !== 'skipped').length
    return { total, answered, ...counts, hintsUsed, subjects: subjectResults, recommendations }
  }

  buildReview(plan: InterviewPlan, responses: InterviewResponseInput[], evaluations: Map<string, InterviewEvaluation>, transcript: ConversationEntry[]) {
    const blueprint = getInterviewBlueprint(plan.blueprintId)!
    const sectionTitle = (id: string) => id === PERSONAL_SECTION_ID ? getInterviewContent().conversation.experience.sectionTitle : blueprint.sections.find((section) => section.id === id)?.title ?? id
    const byItem = new Map(responses.map((response) => [response.itemId, response]))
    const steps = plan.steps.flatMap((step) => {
      const entries = [step.itemId, ...step.followUps.map((followUp) => followUp.itemId).filter((id) => byItem.has(id))]
      return entries.flatMap((itemId) => {
        const item = resolvePlanItem(plan, itemId)
        if (!item) return []
        const response = byItem.get(itemId)
        const evaluation = evaluations.get(itemId)
        return [{
          item: toPublicInterviewItem(item, plan.seed),
          sectionTitle: sectionTitle(step.sectionId),
          ...(itemId !== step.itemId ? { followUpOf: step.itemId } : {}),
          ...(response ? { response } : {}),
          evaluation: evaluation ?? { itemId, result: 'skipped' as const, score: 0, evaluatedBy: 'none' as const, detail: {}, coach: this.coachFor(item, { itemId, answer: {}, hintsUsed: 0, durationMs: 0, skipped: true }, { itemId, result: 'skipped', score: 0, evaluatedBy: 'none', detail: {} }) },
        }]
      })
    })
    const summary = this.summarize(plan, [...evaluations.entries()].map(([itemId, evaluation]) => ({ itemId, evaluation, hintsUsed: byItem.get(itemId)?.hintsUsed ?? 0 })))
    return { title: blueprint.title, interviewer: blueprint.interviewer, options: plan.options, summary, steps, transcript }
  }

  /** Check that a client-held plan is a real plan for current content. */
  validatePlan(plan: InterviewPlan) {
    const blueprint = getInterviewBlueprint(plan.blueprintId)
    if (!blueprint) throw badRequest(`Unknown interview ${plan.blueprintId}`)
    try { validateOptions(blueprint, plan.options) } catch (error) { throw badRequest((error as Error).message) }
    if (plan.options.blueprintId !== plan.blueprintId) throw badRequest('Plan options do not match the interview')
    // Résumé questions exist only in signed-in sessions, built by the server.
    if (plan.personal || plan.options.personalize) throw badRequest('Résumé-informed interviews are only available when signed in')
    const seen = new Set<string>()
    for (const step of plan.steps) {
      const item = getInterviewItem(step.itemId)
      if (!item || item.followUpOf) throw badRequest(`Unknown interview item ${step.itemId}`)
      if (!blueprint.sections.some((section) => section.id === step.sectionId)) throw badRequest(`Unknown section ${step.sectionId}`)
      if (seen.has(step.itemId)) throw badRequest(`Item ${step.itemId} appears twice`)
      seen.add(step.itemId)
      const declared = item.followUps.map((followUp) => `${followUp.when}>${followUp.itemId}`).join('|')
      if (step.followUps.map((followUp) => `${followUp.when}>${followUp.itemId}`).join('|') !== declared) throw badRequest(`Follow-ups for ${step.itemId} do not match content`)
    }
  }

  async reviewLocal(input: InterviewLocalInput) {
    this.validatePlan(input.plan)
    const allowed = planItemIds(input.plan)
    const evaluations = new Map<string, InterviewEvaluation>()
    for (const response of input.responses) {
      if (!allowed.has(response.itemId)) throw badRequest(`Item ${response.itemId} is not part of this interview`)
      evaluations.set(response.itemId, await this.evaluate(response, true, 'browser'))
    }
    return { ...this.buildReview(input.plan, input.responses, evaluations, capTranscript(input.transcript)), ...(input.startedAt ? { startedAt: input.startedAt } : {}) }
  }

  // ── Saved sessions ────────────────────────────────────────────────────────

  private async recentItemIds(userId: string): Promise<string[]> {
    const recent = await db.interviewSession.findMany({ where: { userId }, orderBy: { startedAt: 'desc' }, take: 3, select: { plan: true } })
    return recent.flatMap((session: { plan: Prisma.JsonValue }) => (session.plan as unknown as InterviewPlan).steps.map((step) => step.itemId))
  }

  async createSession(userId: string, options: InterviewOptions) {
    const { personalize, ...rest } = options
    let plan = this.plan(rest, await this.recentItemIds(userId))
    if (personalize) {
      // docs/27 §8: reuse the stored analysis; never a new AI request.
      const inputs = await consultations.personalization(userId)
      if (!inputs) throw badRequest('Analyse your résumé before personalizing an interview')
      const questions = selectPersonalQuestions(rest, inputs.candidates)
      plan = personalizePlan(plan, { resumeVersion: inputs.resumeVersion, intro: personalIntro(inputs.experience), questions })
    }
    const session = await db.interviewSession.create({
      data: { userId, blueprintId: plan.blueprintId, blueprintRevision: plan.blueprintRevision, options: plan.options as never, plan: plan as never, transcript: [] },
      include: { responses: true },
    })
    return this.detail(session)
  }

  private async owned(userId: string, sessionId: string) {
    const session = await db.interviewSession.findFirst({ where: { id: sessionId, userId }, include: { responses: true } })
    if (!session) throw notFound()
    return session
  }

  private sessionView(session: SessionRow) {
    const plan = session.plan as unknown as InterviewPlan
    const blueprint = getInterviewBlueprint(session.blueprintId)
    return {
      id: session.id,
      blueprintId: session.blueprintId,
      blueprintRevision: session.blueprintRevision,
      title: blueprint?.title ?? session.blueprintId,
      options: session.options as unknown as InterviewOptions,
      status: session.status === 'COMPLETED' ? 'completed' as const : 'active' as const,
      currentIndex: session.currentIndex,
      activeDurationMs: session.activeDurationMs,
      answered: session.responses.filter((response) => !response.skipped).length,
      total: plan.steps.length,
      startedAt: session.startedAt.toISOString(),
      updatedAt: session.updatedAt.toISOString(),
      ...(session.completedAt ? { completedAt: session.completedAt.toISOString() } : {}),
      ...(session.summary ? { summary: session.summary as never } : {}),
    }
  }

  private recorded(response: ResponseRow) {
    return {
      itemId: response.itemId,
      answer: response.answer as InterviewAnswer,
      hintsUsed: response.hintsUsed,
      durationMs: response.durationMs,
      skipped: response.skipped,
      evaluation: { itemId: response.itemId, result: response.result as InterviewResult, score: response.score, evaluatedBy: response.evaluatedBy as InterviewEvaluation['evaluatedBy'], detail: response.detail as InterviewEvaluation['detail'] },
    }
  }

  private detail(session: FullSession) {
    const plan = session.plan as unknown as InterviewPlan
    return {
      session: this.sessionView(session),
      script: this.script(plan),
      responses: session.responses.map((response) => this.recorded(response)),
      transcript: session.transcript as unknown as ConversationEntry[],
    }
  }

  async getSession(userId: string, sessionId: string) {
    return this.detail(await this.owned(userId, sessionId))
  }

  async listSessions(userId: string) {
    const sessions = await db.interviewSession.findMany({ where: { userId }, orderBy: { startedAt: 'desc' }, take: 50, include: { responses: { select: { skipped: true } } } })
    return sessions.map((session: SessionRow) => this.sessionView(session))
  }

  async deleteSession(userId: string, sessionId: string) {
    const deleted = await db.interviewSession.deleteMany({ where: { id: sessionId, userId } })
    if (deleted.count === 0) throw notFound()
    return { deleted: true }
  }

  async recordResponse(userId: string, sessionId: string, input: InterviewResponseInput): Promise<InterviewEvaluation> {
    const session = await this.owned(userId, sessionId)
    if (session.status === 'COMPLETED') throw { statusCode: 409, message: 'This interview is already complete' }
    const plan = session.plan as unknown as InterviewPlan
    if (!planItemIds(plan).has(input.itemId)) throw badRequest(`Item ${input.itemId} is not part of this interview`)
    const existing = session.responses.find((response) => response.itemId === input.itemId)
    const options = session.options as unknown as InterviewOptions
    const item = requireItem(input.itemId, plan)
    if (existing) {
      const evaluation = this.recorded(existing).evaluation
      return { ...evaluation, ...(options.mode === 'guided' ? { coach: this.coachFor(item, this.recorded(existing), evaluation) } : {}), duplicate: true }
    }
    const evaluation = await this.evaluate(input, false, 'authoritative', plan)
    try {
      await db.interviewResponse.create({
        data: {
          sessionId, itemId: item.id, itemRevision: item.revision, format: item.format, answer: withoutClientChecks(input.answer) as never, skipped: input.skipped,
          result: evaluation.result, score: evaluation.score, evaluatedBy: evaluation.evaluatedBy, detail: evaluation.detail as never,
          hintsUsed: input.hintsUsed, durationMs: input.durationMs,
        },
      })
    } catch (error) {
      if ((error as { code?: string }).code === 'P2002') return this.recordResponse(userId, sessionId, input)
      throw error
    }
    return { ...evaluation, ...(options.mode === 'guided' ? { coach: this.coachFor(item, input, evaluation) } : {}), duplicate: false }
  }

  async saveTranscript(userId: string, sessionId: string, transcript: ConversationEntry[], currentIndex?: number, activeDurationMs?: number) {
    const session = await this.owned(userId, sessionId)
    const plan = session.plan as unknown as InterviewPlan
    const nextDuration = activeDurationMs !== undefined ? Math.max(session.activeDurationMs, clampActiveDuration(activeDurationMs)) : undefined
    await db.interviewSession.update({
      where: { id: session.id },
      data: {
        transcript: capTranscript(transcript) as never,
        ...(currentIndex !== undefined ? { currentIndex: Math.min(currentIndex, plan.steps.length) } : {}),
        ...(nextDuration !== undefined ? { activeDurationMs: nextDuration } : {}),
      },
    })
    return { saved: true }
  }

  async complete(userId: string, sessionId: string, transcript: ConversationEntry[], activeDurationMs?: number) {
    const session = await this.owned(userId, sessionId)
    const plan = session.plan as unknown as InterviewPlan
    if (session.status === 'COMPLETED') return this.sessionView(session)
    const nextDuration = activeDurationMs !== undefined ? Math.max(session.activeDurationMs, clampActiveDuration(activeDurationMs)) : undefined
    const summary = this.summarize(plan, session.responses.map((response) => ({ itemId: response.itemId, evaluation: this.recorded(response).evaluation, hintsUsed: response.hintsUsed })))
    const updated = await db.interviewSession.update({
      where: { id: session.id },
      data: {
        status: 'COMPLETED',
        completedAt: new Date(),
        currentIndex: plan.steps.length,
        summary: summary as never,
        transcript: capTranscript(transcript) as never,
        ...(nextDuration !== undefined ? { activeDurationMs: nextDuration } : {}),
      },
      include: { responses: true },
    })
    return this.sessionView(updated)
  }

  async review(userId: string, sessionId: string) {
    const session = await this.owned(userId, sessionId)
    const plan = session.plan as unknown as InterviewPlan
    const responses = session.responses.map((response) => this.recorded(response))
    const evaluations = new Map(responses.map((response) => {
      const item = resolvePlanItem(plan, response.itemId)
      return [response.itemId, item ? { ...response.evaluation, coach: this.coachFor(item, response, response.evaluation) } : response.evaluation] as const
    }))
    return {
      sessionId: session.id,
      ...this.buildReview(plan, responses.map(({ evaluation: _evaluation, ...response }) => response), evaluations, session.transcript as unknown as ConversationEntry[]),
      startedAt: session.startedAt.toISOString(),
      ...(session.completedAt ? { completedAt: session.completedAt.toISOString() } : {}),
    }
  }

  /** Save an on-device session: re-evaluate every response on the server first. */
  async importLocal(userId: string, input: InterviewLocalInput) {
    this.validatePlan(input.plan)
    const allowed = planItemIds(input.plan)
    const rows: Prisma.InterviewResponseCreateWithoutSessionInput[] = []
    const evaluations: Array<{ itemId: string; evaluation: InterviewEvaluation; hintsUsed: number }> = []
    const seen = new Set<string>()
    for (const response of input.responses) {
      if (!allowed.has(response.itemId) || seen.has(response.itemId)) throw badRequest(`Item ${response.itemId} is not part of this interview`)
      seen.add(response.itemId)
      const item = requireItem(response.itemId)
      const evaluation = await this.evaluate(response, false, 'authoritative')
      evaluations.push({ itemId: item.id, evaluation, hintsUsed: response.hintsUsed })
      rows.push({
        itemId: item.id, itemRevision: item.revision, format: item.format, answer: withoutClientChecks(response.answer) as never, skipped: response.skipped,
        result: evaluation.result, score: evaluation.score, evaluatedBy: evaluation.evaluatedBy, detail: evaluation.detail as never,
        hintsUsed: response.hintsUsed, durationMs: response.durationMs,
      })
    }
    const startedAt = input.startedAt && !Number.isNaN(Date.parse(input.startedAt)) ? new Date(input.startedAt) : new Date()
    const session = await db.interviewSession.create({
      data: {
        userId, blueprintId: input.plan.blueprintId, blueprintRevision: input.plan.blueprintRevision, options: input.plan.options as never, plan: input.plan as never,
        transcript: capTranscript(input.transcript) as never, startedAt,
        activeDurationMs: clampActiveDuration(input.activeDurationMs),
        currentIndex: input.completed ? input.plan.steps.length : Math.min(input.responses.length, input.plan.steps.length),
        ...(input.completed ? { status: 'COMPLETED' as const, completedAt: new Date(), summary: this.summarize(input.plan, evaluations) as never } : {}),
        responses: { create: rows },
      },
      include: { responses: true },
    })
    return this.sessionView(session)
  }
}

type FullSession = Prisma.InterviewSessionGetPayload<{ include: { responses: true } }>
type SessionRow = Omit<FullSession, 'responses'> & { responses: Array<{ skipped: boolean }> }
type ResponseRow = FullSession['responses'][number]
