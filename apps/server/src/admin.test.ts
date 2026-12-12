import { test, expect } from 'vitest'
import { randomUUID } from 'node:crypto'
import { db } from '@code-trainer/db'

import { ContentAdminService } from './services/ContentAdminService'

test('ContentAdminService creates, validates, and publishes draft content', async () => {
  const service = new ContentAdminService()

  const fixtureId = `test-admin-${randomUUID()}`
  const [category, skill] = await db.$transaction([
    db.category.create({ data: { id: fixtureId, slug: fixtureId, name: 'Test category' } }),
    db.skill.create({ data: { id: fixtureId, slug: fixtureId, name: 'Test skill', description: 'Test skill' } }),
  ])

  try {
    // 1. Create content draft
    const draft = await service.createContent({
      slug: fixtureId,
      type: 'coding_challenge',
      title: 'Test Admin Challenge',
      instruction: 'Declare a variable x equal to 42',
      starterCode: 'let x = 0;',
      solution: 'let x = 42;',
      config: {
        checks: [{ type: 'variableEquals', name: 'x', value: 42 }],
        hints: [{ level: 1, text: 'Assign 42 to x.' }],
        reward: { xp: 20 },
      },
      difficulty: 'beginner',
      primaryCategoryId: category.id,
      skills: [skill.id],
    })

    expect(draft).toBeDefined()
    expect(draft.status).toBe('DRAFT')

    // 2. Validate content item
    const report = await service.validateContent(draft.id)
    expect(report).toBeDefined()
    expect(report.checks.some((c) => c.name === 'Reference solution' && c.status === 'pass')).toBe(true)

    // 3. Publish content item
    const published = await service.publishContent(draft.id)
    expect(published?.status).toBe('PUBLISHED')

    // 4. Query list
    const list = await service.listContent({ search: draft.slug })
    expect(list.length).toBeGreaterThan(0)
    expect(list[0]?.id).toBe(draft.id)
  } finally {
    await db.contentItem.deleteMany({ where: { id: fixtureId } })
    await db.skill.delete({ where: { id: skill.id } })
    await db.category.delete({ where: { id: category.id } })
  }
})
