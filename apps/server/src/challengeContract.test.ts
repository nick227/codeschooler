import { readFileSync } from 'fs'
import { resolve } from 'path'
import { afterAll, describe, expect, it } from 'vitest'
import { load } from 'js-yaml'
import { getChallenge, loadAndValidateCatalog, resetContentCache } from '@code-trainer/learning-engine'
import { ContentService } from './services/ContentService'
import { buildApp, SPEC_PATH } from './app'

type ChallengeResponse = {
  data: {
    id: string
    runtime?: {
      environment: 'worker' | 'dom'
      timeoutMs: number
      maxOutputBytes: number
      capabilities: { network: false | string[]; storage: false | 'local'; timers: boolean; dom: boolean }
    }
    evidence?: { sequenceId: string; role: 'guided-practice' | 'transfer' }
    hints?: unknown
    authoring?: unknown
  }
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

  it('declares runtime and evidence in OpenAPI so noAdditional cannot strip them', () => {
    const spec = load(readFileSync(SPEC_PATH, 'utf-8')) as {
      components: {
        schemas: {
          Challenge: {
            required: string[]
            properties: Record<string, unknown>
          }
        }
      }
    }
    const challenge = spec.components.schemas.Challenge
    expect(challenge.properties).toHaveProperty('runtime')
    expect(challenge.properties).toHaveProperty('evidence')
    expect(challenge.required).toContain('runtime')
  })

  it('keeps runtime in generated SDK types', () => {
    const typesPath = resolve(__dirname, '../../../packages/sdk/src/generated/types.ts')
    const typesSource = readFileSync(typesPath, 'utf-8')
    expect(typesSource).toContain('RuntimeManifest')
    expect(typesSource).toContain('environment: "worker" | "dom"')
    expect(typesSource).toContain('LearningEvidence')
  })

  it('projects DOM runtime through ContentService for Status Panel', () => {
    const challenge = content.getChallenge('js-project-status-show-001') as ChallengeResponse['data']
    expect(challenge.runtime).toMatchObject({
      environment: 'dom',
      capabilities: { dom: true },
    })
    expect(challenge).not.toHaveProperty('hints')
    expect(challenge).not.toHaveProperty('authoring')
  })

  it('preserves runtime through the HTTP OpenAPI serializer', async () => {
    app = await buildApp({ docs: false })

    const authored = getChallenge('js-project-status-show-001')!
    expect(authored.runtime.environment).toBe('dom')

    const response = await app.inject({ method: 'GET', url: '/challenges/js-project-status-show-001' })
    expect(response.statusCode).toBe(200)
    const body = response.json() as ChallengeResponse
    expect(body.data.runtime).toEqual(authored.runtime)
    expect(body.data).not.toHaveProperty('hints')
    expect(body.data).not.toHaveProperty('authoring')
  })

  it('preserves transfer evidence when authored', async () => {
    if (!app) app = await buildApp({ docs: false })

    const authored = getChallenge('variables-transfer')
    if (!authored?.evidence) return

    const response = await app.inject({ method: 'GET', url: `/challenges/${authored.id}` })
    expect(response.statusCode).toBe(200)
    const body = response.json() as ChallengeResponse
    expect(body.data.evidence).toEqual(authored.evidence)
  })
})
