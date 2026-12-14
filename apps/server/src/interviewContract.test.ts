import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { FastifyInstance } from 'fastify'
import { buildApp } from './app'

function stripChallengeExamples(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stripChallengeExamples)
  if (!value || typeof value !== 'object') return value
  const record = value as Record<string, unknown>
  return Object.fromEntries(
    Object.entries(record).map(([key, entry]) => {
      if (key === 'challenge' && entry && typeof entry === 'object' && !Array.isArray(entry)) {
        const { examples: _examples, ...rest } = entry as Record<string, unknown>
        return [key, stripChallengeExamples(rest)]
      }
      return [key, stripChallengeExamples(entry)]
    }),
  )
}

describe('interview API contract', () => {
  let app: FastifyInstance

  beforeAll(async () => { app = await buildApp() })
  afterAll(async () => { await app.close() })

  it('lists collections publicly', async () => {
    const response = await app.inject({ method: 'GET', url: '/interview/catalog' })
    expect(response.statusCode).toBe(200)
    const collection = response.json().data.collections.find((entry: { id: string }) => entry.id === 'interview-frontend-javascript')
    expect(collection).toMatchObject({ collectionType: 'role', executable: true, interviewer: { name: 'Alex Rivera' } })
    expect(collection.questionCounts.standard).toBeGreaterThan(collection.questionCounts.short)
  })

  it('plans an anonymous interview whose serialized script carries no answers', async () => {
    const response = await app.inject({ method: 'POST', url: '/interview/plans', payload: { blueprintId: 'interview-frontend-javascript', seniority: 'mid', length: 'standard', mode: 'mock', hints: true } })
    expect(response.statusCode).toBe(201)
    const body = JSON.stringify(stripChallengeExamples(response.json()))
    for (const forbidden of ['correctOptionIds', 'modelAnswer', 'keyPoints', 'acceptedSolutions', 'referenceSolution', '"hints":[', '"explanation"']) expect(body).not.toContain(forbidden)
    expect(response.json().data.steps.length).toBe(14)
  })

  it('validates input at the boundary and ignores client claims', async () => {
    const missing = await app.inject({ method: 'POST', url: '/interview/plans', payload: { blueprintId: 'interview-frontend-javascript', seniority: 'mid' } })
    expect(missing.statusCode).toBe(400)
    const unoffered = await app.inject({ method: 'POST', url: '/interview/plans', payload: { blueprintId: 'interview-frontend-javascript', seniority: 'staff', length: 'standard', mode: 'mock', hints: true } })
    expect(unoffered.statusCode).toBe(400)
    // Unknown fields are stripped by validation, so a claimed result is never trusted.
    const claim = await app.inject({ method: 'POST', url: '/interview/evaluations', payload: { coach: false, response: { itemId: 'iq-fe-event-loop-order', answer: { selected: ['abcd'] }, hintsUsed: 0, durationMs: 10, skipped: false, result: 'correct', score: 1 } } })
    expect(claim.json().data).toMatchObject({ result: 'incorrect', score: 0 })
    const huge = await app.inject({ method: 'POST', url: '/interview/evaluations', payload: { coach: false, response: { itemId: 'learn:js-array-map-double-120', answer: { source: 'x'.repeat(100_001) }, hintsUsed: 0, durationMs: 10, skipped: false } } })
    expect(huge.statusCode).toBe(400)
  })

  it('evaluates anonymously without storing anything', async () => {
    const response = await app.inject({ method: 'POST', url: '/interview/evaluations', payload: { coach: true, response: { itemId: 'iq-fe-event-loop-order', answer: { selected: ['adcb'] }, hintsUsed: 0, durationMs: 10, skipped: false } } })
    expect(response.statusCode).toBe(200)
    expect(response.json().data).toMatchObject({ result: 'correct', coach: { correctAnswer: ['A D C B'] } })
  })

  it('requires sign-in for saved sessions', async () => {
    for (const [method, url] of [['GET', '/interview/sessions'], ['POST', '/interview/sessions'], ['GET', '/interview/sessions/x/review']] as const) {
      const response = await app.inject({ method, url, ...(method === 'POST' ? { payload: { blueprintId: 'interview-frontend-javascript', seniority: 'mid', length: 'short', mode: 'mock', hints: true } } : {}) })
      expect(response.statusCode, `${method} ${url}`).toBe(401)
    }
  })
})
