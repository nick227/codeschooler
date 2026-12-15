import { randomUUID } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { db } from '@code-trainer/db'
import { getProject } from '@code-trainer/learning-engine'
import type { ProjectSnapshot } from '@code-trainer/project-runtime'
import { ProjectDraftService } from './ProjectDraftService'

// The first getProject call loads and validates the whole content catalog,
// which can take several seconds while the full suite runs in parallel.
vi.setConfig({ testTimeout: 20_000 })

const projectId = 'js-project-tip-calculator'
let userId = ''
let projectFiles: ProjectSnapshot['files'] = []

function snapshot(overrides: Partial<ProjectSnapshot> = {}): ProjectSnapshot {
  return {
    schemaVersion: 1,
    projectId,
    contentRevision: 4,
    files: projectFiles,
    openPaths: ['/js/calc.js'],
    activePath: '/js/calc.js',
    updatedAt: new Date().toISOString(),
    ...overrides,
  }
}

describe('ProjectDraftService', () => {
  const service = new ProjectDraftService()

  beforeAll(async () => {
    projectFiles = getProject(projectId)!.application!.files!
    const user = await db.user.create({ data: { email: `draft-${randomUUID()}@example.test`, passwordHash: 'x', displayName: 'Drafter' } })
    userId = user.id
  })

  afterAll(async () => {
    await db.projectDraft.deleteMany({ where: { userId } })
    await db.user.delete({ where: { id: userId } })
  })

  it('creates, updates with the current version, and rejects stale writes', async () => {
    expect(await service.get(userId, projectId)).toBeNull()
    const created = await service.put(userId, projectId, snapshot(), null)
    expect(created.version).toBe(1)
    const updated = await service.put(userId, projectId, snapshot({ activePath: '/js/main.js', openPaths: ['/js/main.js'] }), 1)
    expect(updated.version).toBe(2)
    expect(updated.snapshot.activePath).toBe('/js/main.js')
    await expect(service.put(userId, projectId, snapshot(), 1)).rejects.toMatchObject({ statusCode: 409 })
    await expect(service.put(userId, projectId, snapshot(), null)).rejects.toMatchObject({ statusCode: 409 })
    expect((await service.get(userId, projectId))?.version).toBe(2)
  })

  it('validates snapshots before storing them', async () => {
    const files = snapshot().files
    for (const bad of [
      snapshot({ projectId: 'js-project-click-counter' }),
      snapshot({ files: [...files, { path: '/__checks__/app.js', content: '' }] }),
      snapshot({ files: [...files, { path: '/a/../../b.js', content: '' }] }),
      snapshot({ openPaths: ['/missing.js'] }),
      snapshot({ schemaVersion: 2 as 1 }),
    ]) {
      await expect(service.put(userId, projectId, bad, 2)).rejects.toMatchObject({ statusCode: 400 })
    }
    await expect(service.put(userId, 'js-project-nope', snapshot({ projectId: 'js-project-nope' }), null)).rejects.toMatchObject({ statusCode: 404 })
  })
})
