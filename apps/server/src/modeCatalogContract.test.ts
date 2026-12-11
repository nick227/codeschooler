import { readFileSync } from 'fs'
import { resolve } from 'path'
import { afterAll, describe, expect, it } from 'vitest'
import { load } from 'js-yaml'
import { listModeItems, loadAndValidateCatalog, resetContentCache } from '@code-trainer/learning-engine'
import { ContentService } from './services/ContentService'
import { buildApp, SPEC_PATH } from './app'

type ModeCatalogItem = {
  id: string
  title: string
  summary: string
  topic?: string
  skills?: string[]
  pattern?: string
  difficulty?: string
  challengeId?: string
}

type ModeResponse = {
  data: {
    mode: string
    title: string
    description: string
    items: ModeCatalogItem[]
  }
}

describe('mode catalog API contract', () => {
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

  it('declares topic in OpenAPI so noAdditional cannot strip it', () => {
    const spec = load(readFileSync(SPEC_PATH, 'utf-8')) as {
      paths: {
        '/modes/{mode}': {
          get: {
            responses: {
              '200': {
                content: {
                  'application/json': {
                    schema: {
                      properties: {
                        data: {
                          properties: {
                            items: {
                              items: {
                                properties: Record<string, unknown>
                              }
                            }
                          }
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    }
    const itemProps =
      spec.paths['/modes/{mode}'].get.responses['200'].content['application/json'].schema.properties.data
        .properties.items.items.properties
    expect(itemProps).toHaveProperty('topic')
    expect(itemProps).toHaveProperty('skills')
    expect(itemProps).toHaveProperty('pattern')
    expect(itemProps).toHaveProperty('difficulty')
  })

  it('keeps topic in generated SDK types', () => {
    const typesPath = resolve(__dirname, '../../../packages/sdk/src/generated/types.ts')
    const typesSource = readFileSync(typesPath, 'utf-8')
    expect(typesSource).toContain('topic?: string')
    expect(typesSource).toContain('pattern?: string')
  })

  it('projects authored categories and interview patterns through ContentService', () => {
    const projects = content.getMode('projects')
    const tip = projects.items.find((item) => item.id === 'js-project-tip-calculator')
    expect(tip).toMatchObject({
      topic: 'javascript.fundamentals',
      skills: expect.arrayContaining(['javascript.variables']),
    })

    const knowledge = content.getMode('knowledge')
    const check = knowledge.items.find((item) => item.id === 'variables-concept-check')
    expect(check).toMatchObject({ topic: 'javascript.fundamentals' })

    const interview = content.getMode('interview')
    const matrix = interview.items.find((item) => item.id === 'js-interview-01-matrix')
    expect(matrix).toMatchObject({ topic: 'bfs', pattern: 'bfs', difficulty: 'medium' })
  })

  it('preserves catalog metadata through the HTTP OpenAPI serializer', async () => {
    app = await buildApp({ docs: false })

    for (const mode of ['projects', 'interview', 'knowledge'] as const) {
      const expected = listModeItems(mode)
      const response = await app.inject({ method: 'GET', url: `/modes/${mode}` })
      expect(response.statusCode).toBe(200)
      const body = response.json() as ModeResponse
      expect(body.data.items.length).toBe(expected.items.length)

      const sampleId = expected.items[0]!.id
      const fromEngine = expected.items.find((item) => item.id === sampleId)!
      const fromHttp = body.data.items.find((item) => item.id === sampleId)!
      expect(fromHttp.topic).toBe(fromEngine.topic)
      expect(fromHttp.title).toBe(fromEngine.title)
      expect(fromHttp.summary).toBe(fromEngine.summary)
      if (fromEngine.skills) expect(fromHttp.skills).toEqual(fromEngine.skills)
      if (fromEngine.pattern) expect(fromHttp.pattern).toBe(fromEngine.pattern)
      if (fromEngine.difficulty) expect(fromHttp.difficulty).toBe(fromEngine.difficulty)
      if (fromEngine.challengeId) expect(fromHttp.challengeId).toBe(fromEngine.challengeId)
    }
  })
})
