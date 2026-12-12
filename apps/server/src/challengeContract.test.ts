import { readFileSync } from 'fs'
import { resolve } from 'path'
import { afterAll, describe, expect, it } from 'vitest'
import { load } from 'js-yaml'
import { getChallenge, loadAndValidateCatalog, resetContentCache } from '@code-trainer/learning-engine'
import { ContentService } from './services/ContentService'
import { buildApp, SPEC_PATH } from './app'

const PUBLIC_CHALLENGE_FIELDS = [
  'id',
  'revision',
  'language',
  'title',
  'instruction',
  'starterCode',
  'skills',
  'level',
  'difficultyScore',
  'tags',
  'guidance',
  'checks',
  'reward',
  'requiresRun',
  'runtime',
  'evidence',
] as const

type ChallengeResponse = {
  data: Record<string, unknown>
}

describe('challenge API contract', () => {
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

  it('declares the full public Challenge projection in OpenAPI', () => {
    const spec = load(readFileSync(SPEC_PATH, 'utf-8')) as {
      components: {
        schemas: {
          Challenge: {
            required: string[]
            properties: Record<string, unknown>
          }
          ChallengeCheck: {
            properties: { type: { enum: string[] } }
          }
        }
      }
    }
    const challenge = spec.components.schemas.Challenge
    for (const field of PUBLIC_CHALLENGE_FIELDS) {
      expect(challenge.properties).toHaveProperty(field)
    }
    expect(challenge.required).toContain('runtime')
    expect(spec.components.schemas.ChallengeCheck.properties.type.enum).toEqual(
      expect.arrayContaining(['arrayEquals', 'objectEquals']),
    )
  })

  it('keeps runtime and check types in generated SDK types', () => {
    const typesPath = resolve(__dirname, '../../../packages/sdk/src/generated/types.ts')
    const typesSource = readFileSync(typesPath, 'utf-8')
    expect(typesSource).toContain('RuntimeManifest')
    expect(typesSource).toContain('environment: "worker" | "dom"')
    expect(typesSource).toContain('LearningEvidence')
    expect(typesSource).toContain('arrayEquals')
    expect(typesSource).toContain('objectEquals')
    expect(typesSource).toContain('difficultyScore?: number')
  })

  it('projects DOM runtime and optional metadata through ContentService', () => {
    const challenge = content.getChallenge('js-dom-create-paragraph-044') as Record<string, unknown>
    expect(challenge.runtime).toMatchObject({
      environment: 'dom',
      capabilities: { dom: true },
    })
    expect(challenge).toMatchObject({
      level: 7,
      difficultyScore: 35,
      tags: expect.arrayContaining(['dom']),
    })
    expect(challenge).not.toHaveProperty('hints')
    expect(challenge).not.toHaveProperty('authoring')
  })

  it('preserves the full public projection through the HTTP OpenAPI serializer', async () => {
    app = await buildApp({ docs: false })

    for (const challengeId of [
      'js-project-status-show-001',
      'js-dom-create-paragraph-044',
      'js-transfer-variables-008',
      'js-create-variable-004',
    ]) {
      const projected = content.getChallenge(challengeId) as Record<string, unknown>
      const response = await app.inject({ method: 'GET', url: `/challenges/${challengeId}` })
      expect(response.statusCode).toBe(200)
      const body = response.json() as ChallengeResponse

      expect(body.data).not.toHaveProperty('hints')
      expect(body.data).not.toHaveProperty('authoring')
      expect(body.data.runtime).toEqual(projected.runtime)
      expect(body.data.checks).toEqual(projected.checks)
      if ('evidence' in projected) expect(body.data.evidence).toEqual(projected.evidence)
      if ('level' in projected) expect(body.data.level).toBe(projected.level)
      if ('difficultyScore' in projected) expect(body.data.difficultyScore).toBe(projected.difficultyScore)
      if ('tags' in projected) expect(body.data.tags).toEqual(projected.tags)
    }

    const authoredDom = getChallenge('js-project-status-show-001')!
    expect(authoredDom.runtime.environment).toBe('dom')
  })
})
