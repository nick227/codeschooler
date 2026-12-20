import { afterAll, describe, expect, it } from 'vitest'
import { getKnowledgeLessonPublic, knowledgeContent, listModeItems, resetContentCache } from '@code-trainer/learning-engine'
import { buildApp } from './app'

describe('Knowledge lesson API contract', () => {
  resetContentCache()
  let app: Awaited<ReturnType<typeof buildApp>>

  afterAll(async () => {
    if (app) await app.close()
  })

  it('serves the whole lesson through the OpenAPI serializer, without answers', async () => {
    app = await buildApp({ docs: false })
    const response = await app.inject({ method: 'GET', url: '/knowledge-lessons/http-methods-and-status' })
    expect(response.statusCode).toBe(200)
    const served = (response.json() as { data: unknown }).data
    // Nothing authored is dropped by the response schema.
    expect(served).toEqual(JSON.parse(JSON.stringify(getKnowledgeLessonPublic('http-methods-and-status'))))
    expect(JSON.stringify(served)).not.toMatch(/"answer"|correctOptionIds|"explanation"|"feedback"/)
  })

  it('places the lesson in its subject and topic and resolves related content', () => {
    const lesson = getKnowledgeLessonPublic('urls-queries-and-routing')!
    expect(lesson.subject).toEqual({ id: 'engineering.http', title: 'Web & HTTP' })
    expect(lesson.topic.title).toBe('Addressing and routing')
    expect(lesson.previous?.id).toBe('fetch-and-status')
    expect(lesson.next?.id).toBe('query-strings')
    expect(lesson.related.interview.length).toBeGreaterThan(0)
    expect(lesson.related.interview.every((link) => link.path.startsWith('/interview/setup/'))).toBe(true)
    // Illustrations are served without how they were made: provenance and review stay in the registry.
    const route = getKnowledgeLessonPublic('route-order')!
    const image = route.sections.flatMap((section) => section.blocks).find((block) => block.kind === 'image') as { asset: { src: string; alt: string } } | undefined
    expect(image?.asset.src).toBe('/knowledge-assets/router-dispatch.svg')
    expect(image?.asset.alt.length).toBeGreaterThan(40)
    expect(JSON.stringify(image)).not.toMatch(/"provenance"|"review"|"credit"|Claude/)
  })

  it('answers 404 for an unknown lesson', async () => {
    app ??= await buildApp({ docs: false })
    const response = await app.inject({ method: 'GET', url: '/knowledge-lessons/no-such-lesson' })
    expect(response.statusCode).toBe(404)
  })

  it('serves registered illustrations with a script-free policy, and nothing else', async () => {
    app ??= await buildApp({ docs: false })
    const response = await app.inject({ method: 'GET', url: '/knowledge-assets/router-dispatch.svg' })
    expect(response.statusCode).toBe(200)
    expect(response.headers['content-type']).toContain('image/svg+xml')
    expect(response.headers['content-security-policy']).toContain("default-src 'none'")
    expect(response.headers['x-content-type-options']).toBe('nosniff')
    expect(response.body).toContain('<svg')
    for (const url of ['/knowledge-assets/assets.yaml', '/knowledge-assets/missing.svg', '/knowledge-assets/..%2Fsubjects.yaml']) {
      expect((await app.inject({ method: 'GET', url })).statusCode, url).toBeGreaterThanOrEqual(400)
    }
  })

  it('lists focused modules in library order and hides the quiz sets they absorbed', () => {
    const items = listModeItems('knowledge').items
    const ids = items.map((item) => item.id)
    const lessons = items.filter((item) => item.kind === 'lesson')
    expect(lessons.slice(0, 9).map((item) => item.id)).toEqual([
      'intro-what-a-program-is', 'intro-input-process-output', 'intro-data-and-memory', 'intro-reading-before-writing',
      'js-intro-where-it-runs', 'js-intro-statements-and-expressions', 'js-intro-syntax-as-grammar',
      'js-intro-feedback-loop', 'js-intro-browser-page',
    ])
    // Every published module appears once, in library order.
    const library = knowledgeContent().library.subjects.flatMap((subject) => subject.topics.flatMap((topic) => topic.lessons))
    expect(lessons.map((item) => item.id)).toEqual(library)
    // Reading time is positive metadata, not an editorial length limit.
    expect(lessons.every((item) => Number.isFinite(item.readingMinutes) && (item.readingMinutes ?? 0) >= 1)).toBe(true)
    expect(ids).not.toContain('http-status-comparison')
    expect(ids).not.toContain('web-and-http-review')
    expect(ids).not.toContain('web-and-http-practice')
    // Learn checkpoint sets fold into the modules that teach them, like practice sets.
    for (const folded of ['variables-concept-check', 'values-operators-concept-check', 'conditionals-concept-check', 'conditionals-review',
      'functions-concept-check', 'functions-scope-check', 'async-promises-check', 'loops-concept-check', 'loops-iteration-review']) {
      expect(ids).not.toContain(folded)
    }
    expect(lessons[0]).toMatchObject({ level: 'beginner', lessonTopic: { id: 'intro-programming', title: 'Programming Basics' } })
    expect(lessons[0]!.sections!.map((section) => section.id)).toEqual(['instructions'])
  })

  it('keeps catalog metadata through the OpenAPI serializer', async () => {
    app ??= await buildApp({ docs: false })
    const response = await app.inject({ method: 'GET', url: '/modes/knowledge' })
    const items = (response.json() as { data: { items: Array<Record<string, unknown>> } }).data.items
    const served = items.find((item) => item.id === 'urls-queries-and-routing')
    expect(served).toMatchObject({ kind: 'lesson', level: 'beginner', lessonTopic: { title: 'Addressing and routing' } })
    expect((served?.sections as unknown[]).length).toBe(1)
  })

  it('lists reading activity only for a signed-in reader', async () => {
    app ??= await buildApp({ docs: false })
    expect((await app.inject({ method: 'GET', url: '/knowledge-reading' })).statusCode).toBe(401)
  })
})
