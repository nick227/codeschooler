import assert from 'node:assert/strict'
import test from 'node:test'
import { randomUUID } from 'node:crypto'
import { db } from '@code-trainer/db'
import { readFileSync, existsSync } from 'fs'
import { join } from 'path'

const envPath = join(__dirname, '../../../.env')
if (existsSync(envPath)) {
  const envConfig = readFileSync(envPath, 'utf-8')
  for (const line of envConfig.split('\n')) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const equalsIdx = trimmed.indexOf('=')
    if (equalsIdx > 0) {
      const key = trimmed.slice(0, equalsIdx).trim()
      let val = trimmed.slice(equalsIdx + 1).trim()
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1)
      }
      if (!process.env[key]) {
        process.env[key] = val
      }
    }
  }
}

import { YamlContentRepository } from './yaml-repository'
import { PrismaContentRepository } from './prisma-repository'

test('YamlContentRepository loads items, skills, and categories', async () => {
  const repo = new YamlContentRepository()
  const skills = await repo.listSkills()
  assert.ok(skills.length > 0)
  assert.ok(skills.some((s) => s.id === 'javascript.variables'))

  const categories = await repo.listCategories()
  assert.ok(categories.length > 0)

  const item = await repo.getItem('js-create-variable-004')
  assert.ok(item)
  assert.equal(item?.type, 'coding_challenge')

  const rev = await repo.getRevision('js-create-variable-004')
  assert.ok(rev)
  assert.equal(rev?.revision, 1)
})

test('PrismaContentRepository queries persisted content and filters by type', async () => {
  const fixtureId = `repository-test-${randomUUID()}`
  await db.$transaction([
    db.skill.create({ data: { id: fixtureId, slug: fixtureId, name: 'Repository test skill', description: 'Repository test skill' } }),
    db.contentItem.create({ data: { id: fixtureId, slug: fixtureId, type: 'coding_challenge' } }),
    db.contentItem.create({ data: { id: `${fixtureId}-question`, slug: `${fixtureId}-question`, type: 'knowledge_question' } }),
  ])
  try {
    const repo = new PrismaContentRepository()
    const skills = await repo.listSkills()
    assert.ok(skills.some((skill) => skill.id === fixtureId))

    const items = await repo.queryItems({ type: 'coding_challenge', search: fixtureId })
    assert.deepEqual(items.map((item) => item.id), [fixtureId])
    assert.ok(items.every((item) => item.type === 'coding_challenge'))
  } finally {
    await db.contentItem.deleteMany({ where: { id: { in: [fixtureId, `${fixtureId}-question`] } } })
    await db.skill.delete({ where: { id: fixtureId } })
  }
})
