/**
 * Internal live acceptance against a running server (docs/28).
 *
 *   tsx bench/live-internal.ts register            # creates the internal and outsider test accounts
 *   tsx bench/live-internal.ts run <internalEmail> <outsiderEmail>
 *
 * All candidate data is synthetic. Reads the gateway ledger (AiRequest) for
 * request counts, tokens, cost and latency. Never reads or prints the API key.
 */
import { db } from '@code-trainer/db'
import { getChallenge, getInterviewItem } from '@code-trainer/learning-engine'

const API = process.env.API ?? 'http://localhost:3011'
const PASSWORD = 'internal-test-password-1'

const RESUME = `Jordan Example
jordan.example@example.test | +1 555 0100 | github.com/jordan-example
123 Example Street, Springfield, IL 62701

Senior Backend Engineer, Example Freight (2021 - present)
- Designed the shipment-tracking API in Node.js and TypeScript, serving 3 million requests a day.
- Introduced idempotency keys for carrier webhooks after duplicate deliveries double-billed customers.
- Led the move from a single MySQL instance to a primary with two read replicas.
- Mentored two junior engineers.

Backend Developer, Example Clinics (2018 - 2021)
- Built appointment booking endpoints with Express and PostgreSQL.
- Wrote integration tests with Jest; responsible for the CI pipeline.

Skills: Node.js, TypeScript, PostgreSQL, MySQL, Redis, Docker, AWS (ECS, SQS)
Education: BSc Computer Science, Example University (2018)`

class Client {
  cookie = ''
  async call(method: string, path: string, body?: unknown, expect: number[] = [200, 201, 204]) {
    const response = await fetch(API + path, { method, headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(this.cookie ? { cookie: this.cookie } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) })
    const set = response.headers.get('set-cookie'); if (set) this.cookie = set.split(';')[0]!
    const text = await response.text()
    if (!expect.includes(response.status)) throw new Error(`${method} ${path} → ${response.status} ${text.slice(0, 300)}`)
    const json = text ? JSON.parse(text) : null
    return json?.data ?? json
  }
  async login(email: string) { await this.call('POST', '/auth/login', { email, password: PASSWORD }) }
}

async function ledger(userId: string, since: Date) {
  return db.aiRequest.findMany({ where: { userId, createdAt: { gte: since } }, orderBy: { createdAt: 'asc' } })
}

/** A partial answer from the authored model answer: realistic, imperfect, synthetic. */
function writtenAnswer(itemId: string): string {
  const item = getInterviewItem(itemId)
  const sentences = (item?.modelAnswer ?? '').split(/(?<=\.)\s+/).filter(Boolean)
  const kept = sentences.slice(0, Math.max(1, Math.ceil(sentences.length / 2))).join(' ')
  return kept ? `${kept} I'd also keep it simple at first and add complexity only when we measure a need.` : 'I would start with the simplest design and measure before optimizing.'
}

async function answerAll(client: Client, sessionId: string, steps: Array<{ item: { id: string; format: string } }>) {
  let choice = 0
  for (const step of steps) {
    const id = step.item.id
    const item = id.startsWith('rq-') ? undefined : getInterviewItem(id)
    const base = { itemId: id, hintsUsed: 0, durationMs: 30_000, skipped: false }
    let answer: Record<string, unknown> = {}
    if (step.item.format === 'short-response') {
      answer = { text: id.startsWith('rq-')
        ? 'At Example Freight carriers retried webhooks, and customers were billed twice. I added an idempotency key per carrier event, stored with the processing result under a unique index, so retries return the stored result. Duplicate charges stopped; I would add monitoring on rejected duplicates earlier next time.'
        : writtenAnswer(id), inputMode: 'text' }
    } else if (step.item.format === 'coding' && item?.challengeId) {
      const challenge = getChallenge(item.challengeId)!
      answer = { source: challenge.authoring.acceptedSolutions[0]!.source, checks: challenge.checks.map(() => true) }
    } else if (step.item.format === 'factual' && item?.factual) {
      answer = { text: item.factual.accepted[0]!, inputMode: 'text' }
    } else if (item?.question && 'correctOptionIds' in item.question.answer) {
      // Alternate right and wrong so the review has both.
      const correct = item.question.answer.correctOptionIds
      const wrong = (item.question as { options?: Array<{ id: string }> }).options?.find((option) => !correct.includes(option.id))?.id
      answer = { selected: choice++ % 2 === 0 || !wrong ? correct : [wrong] }
    } else {
      await client.call('POST', `/interview/sessions/${sessionId}/responses`, { ...base, skipped: true, answer: {} })
      continue
    }
    await client.call('POST', `/interview/sessions/${sessionId}/responses`, { ...base, answer })
  }
}

async function register() {
  const stamp = Date.now()
  for (const role of ['internal', 'outsider']) {
    const client = new Client()
    const email = `ai-${role}-${stamp}@test.local`
    await client.call('POST', '/auth/register', { email, password: PASSWORD, displayName: role === 'internal' ? 'Internal Tester' : 'Outside Tester', username: `ai-${role}-${stamp}`.slice(0, 20) })
    const me = await client.call('GET', '/auth/me')
    console.log(`${role.toUpperCase()} ${email} ${me.id}`)
  }
}

async function run(internalEmail: string, outsiderEmail: string) {
  const out: string[] = []
  const log = (line: string) => { out.push(line); console.log(line) }
  const started = new Date()
  const internal = new Client(); await internal.login(internalEmail)
  const outsider = new Client(); await outsider.login(outsiderEmail)
  const internalId = (await internal.call('GET', '/auth/me')).id as string
  const outsiderId = (await outsider.call('GET', '/auth/me')).id as string

  // Outsider: AI unavailable; standard interview, review and upload make no requests.
  const outsiderStatus = await outsider.call('GET', '/ai/status')
  log(`outsider AI available: ${outsiderStatus.features.map((f: { feature: string; available: boolean }) => `${f.feature}=${f.available}`).join(', ')}`)
  await outsider.call('PUT', '/resume', { filename: 'cv.txt', contentType: 'text/plain', data: Buffer.from(RESUME).toString('base64') })
  await outsider.call('PUT', '/ai/consent/resume')
  await outsider.call('POST', '/resume/analysis', undefined, [503])
  const plain = await outsider.call('POST', '/interview/sessions', { blueprintId: 'interview-backend-nodejs', seniority: 'senior', length: 'short', mode: 'mock', hints: true })
  await answerAll(outsider, plain.session.id, plain.script.steps)
  await outsider.call('POST', `/interview/sessions/${plain.session.id}/complete`, { transcript: [] })
  await outsider.call('GET', `/interview/sessions/${plain.session.id}/review`)
  const outsiderAssessment = await outsider.call('GET', `/interview/sessions/${plain.session.id}/assessment`)
  log(`outsider feedback available: ${outsiderAssessment.available}; outsider ledger rows: ${(await ledger(outsiderId, started)).length}`)

  // Internal: upload (0), analysis (1), repeat (0), consultation (0), summary (1), repeat (0).
  await internal.call('PUT', '/resume', { filename: 'jordan-cv.txt', contentType: 'text/plain', data: Buffer.from(RESUME).toString('base64') })
  log(`internal rows after upload: ${(await ledger(internalId, started)).length}`)
  await internal.call('PUT', '/ai/consent/resume')
  let overview = await internal.call('POST', '/resume/analysis')
  overview = await internal.call('POST', '/resume/analysis')
  overview = await internal.call('GET', '/resume/consultation')
  log(`internal rows after analysis ×2 and reload: ${(await ledger(internalId, started)).length}`)
  overview = await internal.call('POST', '/resume/consultation')
  const answers: Record<string, string> = {
    experience: 'The webhook idempotency work at Example Freight. It fixed real billing errors and I owned it end to end.',
    expertise: 'Node.js APIs and MySQL scaling are where I am strongest; I am less experienced with front-end work.',
    strengths: 'I would lead with the double-billing fix, because it shows judgment and a measurable outcome.',
    evidence: 'Duplicate charges dropped to zero after the change, about 40 a week before.',
    roles: 'Staff backend or platform roles, ideally in logistics or payments.',
    preparation: 'System design interviews; I have not done one in three years.',
    compensation: 'I have not looked at market data yet.',
  }
  await internal.call('PUT', '/resume/consultation', { transcript: [], answers, currentIndex: 7, completed: true })
  overview = await internal.call('POST', '/resume/consultation/summary')
  await internal.call('POST', '/resume/consultation/summary')
  log(`internal rows after summary ×2: ${(await ledger(internalId, started)).length}`)

  // Résumé-informed interview (0 at start), then feedback (1), repeat (0).
  const detail = await internal.call('POST', '/interview/sessions', { blueprintId: 'interview-backend-nodejs', seniority: 'senior', length: 'standard', mode: 'mock', hints: true, personalize: true })
  log(`internal rows after personalized start: ${(await ledger(internalId, started)).length}; résumé questions: ${detail.script.plan.personal?.questions.length ?? 0}`)
  await answerAll(internal, detail.session.id, detail.script.steps)
  await internal.call('POST', `/interview/sessions/${detail.session.id}/complete`, { transcript: [] })
  await internal.call('GET', `/interview/sessions/${detail.session.id}/review`)
  await internal.call('PUT', '/ai/consent/interview')
  const assessment = await internal.call('POST', `/interview/sessions/${detail.session.id}/assessment`)
  await internal.call('POST', `/interview/sessions/${detail.session.id}/assessment`)
  await internal.call('GET', `/interview/sessions/${detail.session.id}/assessment`)
  log(`internal rows after feedback ×2 and reload: ${(await ledger(internalId, started)).length}`)

  const rows = await ledger(internalId, started)
  for (const row of rows) log(`ledger ${row.feature} ${row.model} ${row.status}${row.failure ? ` (${row.failure})` : ''} in=${row.inputTokens} cached=${row.cachedInputTokens} out=${row.outputTokens} cost=$${(Number(row.costMicros ?? 0n) / 1e6).toFixed(5)} reserved=$${(Number(row.reservedMicros) / 1e6).toFixed(5)} ${row.latencyMs}ms`)
  const result = {
    analysis: overview.analysis,
    summary: overview.consultation?.summary,
    personalQuestions: detail.script.plan.personal,
    assessment: assessment.assessment,
  }
  console.log('RESULT ' + JSON.stringify(result))
}

const [command, ...args] = process.argv.slice(2)
const main = command === 'register' ? register() : run(args[0]!, args[1]!)
main.then(() => db.$disconnect()).catch(async (error: unknown) => { console.error((error as Error).message); await db.$disconnect(); process.exit(1) })
