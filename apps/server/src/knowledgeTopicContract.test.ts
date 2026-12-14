import { afterAll, describe, expect, it } from 'vitest'
import { getKnowledgeTopicPublic, listModeItems, resetContentCache } from '@code-trainer/learning-engine'
import { buildApp } from './app'

describe('Knowledge topic API contract', () => {
  resetContentCache()
  let app: Awaited<ReturnType<typeof buildApp>>

  afterAll(async () => {
    if (app) await app.close()
  })

  it('serves the whole topic through the OpenAPI serializer, without answers', async () => {
    app = await buildApp({ docs: false })
    const response = await app.inject({ method: 'GET', url: '/knowledge-topics/http-methods-and-status' })
    expect(response.statusCode).toBe(200)
    const served = (response.json() as { data: unknown }).data
    // Nothing authored is dropped by the response schema.
    expect(served).toEqual(JSON.parse(JSON.stringify(getKnowledgeTopicPublic('http-methods-and-status'))))
    expect(JSON.stringify(served)).not.toMatch(/"answer"|correctOptionIds|"explanation"/)
  })

  it('answers 404 for an unknown topic', async () => {
    app ??= await buildApp({ docs: false })
    const response = await app.inject({ method: 'GET', url: '/knowledge-topics/no-such-topic' })
    expect(response.statusCode).toBe(404)
  })

  it('lists topics in the catalog and hides the quiz sets they absorbed', () => {
    const items = listModeItems('knowledge').items
    const ids = items.map((item) => item.id)
    expect(items.filter((item) => item.kind === 'topic').map((item) => item.id)).toEqual(['http-methods-and-status', 'urls-queries-and-routing'])
    expect(ids).not.toContain('http-status-comparison')
    expect(ids).not.toContain('web-and-http-review')
    expect(ids).not.toContain('web-and-http-practice')
  })
})
