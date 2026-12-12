import { readFileSync } from 'fs'
import { resolve } from 'path'
import { afterAll, describe, expect, it } from 'vitest'
import { load } from 'js-yaml'
import { getQuizSetPublic, loadAndValidateCatalog, resetContentCache } from '@code-trainer/learning-engine'
import { ContentService } from './services/ContentService'
import { buildApp, SPEC_PATH } from './app'

type QuizResponse = {
  data: {
    id: string
    purpose: string
    evidenceSequenceId?: string
    category: string
    questions: Array<Record<string, unknown>>
  }
}

describe('quiz set API contract', () => {
  resetContentCache()
  const { errors } = loadAndValidateCatalog()
  const content = new ContentService()
  let app: Awaited<ReturnType<typeof buildApp>>

  afterAll(async () => {
    if (app) await app.close()
  })

  it('keeps the authored curriculum valid before projection', () => {
    expect(errors).toEqual([])
  })

  it('declares PublicQuizSet in OpenAPI so noAdditional cannot strip learner fields', () => {
    const spec = load(readFileSync(SPEC_PATH, 'utf-8')) as {
      components: { schemas: { PublicQuizSet: { properties: Record<string, unknown>; required: string[] } } }
      paths: {
        '/quiz-sets/{quizSetId}': {
          get: {
            responses: {
              '200': {
                content: {
                  'application/json': {
                    schema: { properties: { data: { $ref?: string } } }
                  }
                }
              }
            }
          }
        }
      }
    }
    const quiz = spec.components.schemas.PublicQuizSet
    expect(quiz.required).toEqual(
      expect.arrayContaining(['id', 'revision', 'category', 'purpose', 'questions']),
    )
    expect(quiz.properties).toHaveProperty('evidenceSequenceId')
    expect(quiz.properties).not.toHaveProperty('answer')
    expect(
      spec.paths['/quiz-sets/{quizSetId}'].get.responses['200'].content['application/json'].schema.properties.data.$ref,
    ).toContain('PublicQuizSet')
  })

  it('keeps PublicQuizSet in generated SDK types', () => {
    const typesPath = resolve(__dirname, '../../../packages/sdk/src/generated/types.ts')
    const typesSource = readFileSync(typesPath, 'utf-8')
    expect(typesSource).toContain('PublicQuizSet')
    expect(typesSource).toContain('evidenceSequenceId?: string')
  })

  it('preserves concept-check metadata and omits answers through HTTP', async () => {
    app = await buildApp({ docs: false })
    const projected = content.getQuizSet('variables-concept-check') as QuizResponse['data']
    const authored = getQuizSetPublic('variables-concept-check')!

    expect(projected.purpose).toBe('concept-check')
    expect(projected.evidenceSequenceId).toBe(authored.evidenceSequenceId)

    const response = await app.inject({ method: 'GET', url: '/quiz-sets/variables-concept-check' })
    expect(response.statusCode).toBe(200)
    const body = response.json() as QuizResponse
    expect(body.data.purpose).toBe(projected.purpose)
    expect(body.data.evidenceSequenceId).toBe(projected.evidenceSequenceId)
    expect(body.data.category).toBe(projected.category)
    for (const question of body.data.questions) {
      expect(question).not.toHaveProperty('answer')
    }
  })
})
