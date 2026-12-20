import type { FastifyInstance } from 'fastify'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { db } from '@code-trainer/db'
import { buildApp } from './app'
import { syncCommunityAnnouncements } from './services/communityActivity'

vi.setConfig({ testTimeout: 20_000 })

let app: FastifyInstance
const key = 'system:announcement:test-announcement-river'

async function riverAnnouncements() {
  const items = (await app.inject({ method: 'GET', url: '/community/entries?feed=true&sort=recent&limit=50' })).json().data.items as Array<{ announcement: { id: string } | null; activity: unknown; author: unknown }>
  return items.filter((item) => item.announcement)
}

describe('Community announcements', () => {
  beforeAll(async () => { app = await buildApp() })
  afterAll(async () => {
    await db.communityEntry.deleteMany({ where: { rollupKey: key } })
    await syncCommunityAnnouncements()
    await app.close()
  })

  it('posts, updates and unpublishes announcements from the YAML list', async () => {
    const item = { id: 'test-announcement-river', publishedAt: '2099-01-01', title: 'Test note', body: 'First body.', href: '/knowledge', linkLabel: 'Browse' }
    await syncCommunityAnnouncements([item])
    let found = (await riverAnnouncements()).find((entry) => entry.announcement?.id === item.id)
    expect(found).toEqual(expect.objectContaining({
      announcement: { id: item.id, title: 'Test note', body: 'First body.', href: '/knowledge', linkLabel: 'Browse' },
      activity: null,
      author: null,
    }))

    await syncCommunityAnnouncements([{ ...item, body: 'Edited body.', href: undefined, linkLabel: undefined }])
    found = (await riverAnnouncements()).find((entry) => entry.announcement?.id === item.id)
    expect(found?.announcement).toEqual({ id: item.id, title: 'Test note', body: 'Edited body.', href: null, linkLabel: 'Open' })
    expect(await db.communityEntry.count({ where: { rollupKey: key } })).toBe(1)

    await syncCommunityAnnouncements([])
    expect((await riverAnnouncements()).find((entry) => entry.announcement?.id === item.id)).toBeUndefined()
  })
})
