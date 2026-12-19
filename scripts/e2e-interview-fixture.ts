/**
 * Real interview server behaviour for stubbed Playwright specs.
 *   fixture <blueprintId> <seniority> <length> <mode>  → catalog, a deterministic script and correct answers
 *   plan | evaluate | hint | review                    → reads the request body from stdin
 * Planning, Judgment (including the QuickJS authority) and review come from
 * the same InterviewService the API uses; nothing touches the database.
 */
import { readFileSync } from 'node:fs'
import { buildInterviewScript, getChallenge, getInterviewItem, planInterview } from '@code-trainer/learning-engine'
import { InterviewService } from '../apps/server/src/services/InterviewService'
import { MockProvider } from '../apps/server/src/ai/providers/mock'
import { resumeAnalysisInput, validateResumeAnalysis } from '../apps/server/src/resume/analysis'
import { buildSteps, findings } from '../apps/server/src/resume/ConsultationService'
import { redactResume } from '../apps/server/src/resume/redact'
import { getInterviewContent } from '@code-trainer/learning-engine'

const service = new InterviewService()
const [command, ...args] = process.argv.slice(2)
const input = () => JSON.parse(readFileSync(0, 'utf8') || '{}')

function correctAnswer(itemId: string) {
  const item = getInterviewItem(itemId)!
  if (item.format === 'choice') {
    const answer = item.question!.answer
    return { selected: 'correctOptionIds' in answer ? answer.correctOptionIds : 'value' in answer ? [String(answer.value)] : 'orderedItemIds' in answer ? answer.orderedItemIds : answer.pairs.map((pair) => `${pair.leftId}:${pair.rightId}`) }
  }
  if (item.format === 'coding') return { source: getChallenge(item.challengeId!)!.authoring.acceptedSolutions[0]!.source }
  if (item.format === 'factual') return { text: item.factual!.accepted[0]! }
  if (item.format === 'short-response') return { text: item.keyPoints!.map((point) => point.terms[0]).join(', and ') }
  return { stageSelections: item.stages!.map((stage) => ('correctOptionIds' in stage.question.answer ? stage.question.answer.correctOptionIds : [])), text: item.wrapUp!.keyPoints.map((point) => point.terms[0]).join(', and ') }
}

function findSeededFixture(
  blueprintId: string,
  seniority: 'junior' | 'mid' | 'senior',
  length: 'short' | 'standard' | 'deep',
  mode: 'mock' | 'guided',
  predicate: (plan: ReturnType<typeof planInterview>, items: Array<NonNullable<ReturnType<typeof getInterviewItem>>>) => boolean,
) {
  for (let seed = 0; seed < 500; seed++) {
    const plan = planInterview({ blueprintId, seniority, length, mode, hints: true, seed: `e2e-${seed}` })
    const items = plan.steps.map((step) => getInterviewItem(step.itemId)!)
    if (!predicate(plan, items)) continue
    const { shortfall: _shortfall, ...cleanPlan } = plan
    const script = buildInterviewScript(cleanPlan)
    const ids = plan.steps.flatMap((step) => [step.itemId, ...step.followUps.map((entry) => entry.itemId)])
    return { catalog: service.catalog(), script, answers: Object.fromEntries(ids.map((id) => [id, correctAnswer(id)])) }
  }
  throw new Error('no suitable seed')
}

async function main() {
  if (command === 'fixture') {
    const [blueprintId, seniority, length, mode, needs = 'full'] = args as [string, 'mid', 'short', 'mock', 'full' | 'coding']
    if (!blueprintId) return void process.stdout.write(JSON.stringify({ catalog: service.catalog() }))
    // First seed whose plan has a coding item, a written answer and a follow-up that fires on a correct answer;
    // with "coding", any plan that has a coding item.
    const payload = findSeededFixture(blueprintId, seniority, length, mode, (plan, items) => {
      if (needs === 'coding') return items.some((item) => item.format === 'coding')
      const followUp = plan.steps.find((step) => step.followUps.some((entry) => entry.when === 'correct' || entry.when === 'answered'))
      return Boolean(followUp && items.some((item) => item.format === 'coding') && items.some((item) => item.format === 'short-response'))
    })
    process.stdout.write(JSON.stringify(payload))
    return
  }
  if (command === 'formats') {
    const [blueprintId, seniority, length, mode, csvFormats = ''] = args as [string, 'junior' | 'mid' | 'senior', 'short' | 'standard' | 'deep', 'mock' | 'guided', string]
    const required = csvFormats.split(',').map((entry) => entry.trim()).filter(Boolean)
    const payload = findSeededFixture(blueprintId, seniority, length, mode, (_plan, items) => required.every((fmt) => items.some((item) => item.format === fmt)))
    process.stdout.write(JSON.stringify(payload))
    return
  }
  if (command === 'consultation') {
    // A consultation built by the real analysis contract, mock provider and agenda builder.
    const resume = 'Riley Example\nriley@example.com\nFull Stack Developer, Example Health (2021 - present)\nBuilt a patient booking app in TypeScript and React used by 40 clinics.\nResponsible for the Node.js API.'
    const preview = redactResume(resume)
    const outcome = await new MockProvider().generate({ feature: 'resume-analysis', model: 'mock', instructions: '', input: '', data: resumeAnalysisInput(preview.text), schemaName: 'resume_analysis', schema: {}, maxOutputTokens: 1, reasoningEffort: 'low', timeoutMs: 1000 })
    if (!outcome.ok) throw new Error('mock analysis failed')
    const validated = validateResumeAnalysis(outcome.output, { sha256: 'x', version: 1, text: preview.text })
    if (!validated.ok) throw new Error(validated.error)
    const { consultation, taxonomy } = getInterviewContent()
    return void process.stdout.write(JSON.stringify({
      preview,
      analysis: {
        findings: findings(validated.value, {}),
        roles: validated.value.roles.map((role) => ({ ...role, title: taxonomy.roles.find((entry) => entry.id === role.roleId)!.title })),
        subjects: validated.value.subjects.map((subject) => ({ ...subject, title: taxonomy.subjects.find((entry) => entry.id === subject.subjectId)!.title })),
        questions: validated.value.questions.map(({ id, text, factId }) => ({ id, text, factId })),
      },
      personalizedSteps: buildSteps(validated.value, {}),
      generalSteps: buildSteps(null, {}),
      content: consultation,
    }))
  }
  const body = input()
  if (command === 'plan') return void process.stdout.write(JSON.stringify(service.script(service.plan(body))))
  if (command === 'evaluate') return void process.stdout.write(JSON.stringify(await service.evaluate(body.response, body.coach, 'browser')))
  if (command === 'hint') return void process.stdout.write(JSON.stringify(service.hint(body.itemId, body.level)))
  if (command === 'assessment') {
    // A finished behavioral interview, its review, and feedback built by the
    // real evidence builder, mock provider, validator and view.
    const { AssessmentService } = await import('../apps/server/src/services/AssessmentService')
    const { validateAssessment } = await import('../apps/server/src/ai/assessment')
    const { shortfall: _shortfall, ...plan } = planInterview({ blueprintId: 'interview-behavioral-professional', seniority: 'mid', length: 'short', mode: 'mock', hints: true, seed: 'e2e-assessment' })
    const text = 'I led the migration of our booking service, and I measured the result with the error rate.'
    const responses = plan.steps.map((step) => ({ itemId: step.itemId, answer: { text, inputMode: 'text' as const }, hintsUsed: 0, durationMs: 1000, skipped: false }))
    const review = await service.reviewLocal({ plan, responses, transcript: [], completed: true })
    const assessments = new AssessmentService() as unknown as {
      evidence: (session: unknown, consents: string[]) => { evidence: never; questions: Map<string, string> }
      view: (...args: unknown[]) => unknown
    }
    const session = { id: 's1', status: 'COMPLETED', plan, responses: responses.map((response) => ({ ...response, result: 'answered', detail: {} })) }
    const { evidence, questions } = assessments.evidence(session, [])
    const outcome = await new MockProvider().generate({ feature: 'interview-assessment', model: 'mock', instructions: '', input: '', data: evidence, schemaName: 'interview_assessment', schema: {}, maxOutputTokens: 1, reasoningEffort: 'low', timeoutMs: 1000 })
    if (!outcome.ok) throw new Error('mock assessment failed')
    const validated = validateAssessment(outcome.output, evidence)
    if (!validated.ok) throw new Error(validated.error)
    return void process.stdout.write(JSON.stringify({ review: { sessionId: 's1', ...review, startedAt: '2026-12-13T10:00:00.000Z', completedAt: '2026-12-13T10:20:00.000Z' }, assessment: assessments.view(validated.value, new Date('2026-12-13T10:30:00.000Z'), true, evidence, questions) }))
  }
  if (command === 'review') return void process.stdout.write(JSON.stringify(await service.reviewLocal(body)))
  throw new Error(`unknown command ${command}`)
}

void main()
