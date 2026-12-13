import { describe, expect, it, vi } from 'vitest'
import type { ProjectSnapshot } from '@code-trainer/project-runtime'
import { ProjectDraftSync, type ProjectDraftApi, type ServerProjectDraft } from './projectDraftSync'

function memoryStorage() {
  const map = new Map<string, string>()
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => void map.set(key, value),
    removeItem: (key: string) => void map.delete(key),
  }
}

function snap(content: string, updatedAt: string): ProjectSnapshot {
  return {
    schemaVersion: 1,
    projectId: 'p1',
    contentRevision: 1,
    files: [{ path: '/js/main.js', content }],
    openPaths: ['/js/main.js'],
    activePath: '/js/main.js',
    updatedAt,
  }
}

function fakeServer(initial: ServerProjectDraft | null = null) {
  let current = initial
  const api: ProjectDraftApi & { puts: number } = {
    puts: 0,
    async get() {
      return current
    },
    async put(_projectId, snapshot, baseVersion) {
      api.puts += 1
      if ((current?.version ?? null) !== baseVersion) throw Object.assign(new Error('stale'), { status: 409 })
      current = { version: (current?.version ?? 0) + 1, snapshot, updatedAt: snapshot.updatedAt }
      return current
    },
  }
  return { api, read: () => current, write: (draft: ServerProjectDraft) => { current = draft } }
}

describe('ProjectDraftSync', () => {
  it('keeps anonymous drafts on this device only', async () => {
    const storage = memoryStorage()
    const server = fakeServer()
    const sync = new ProjectDraftSync('p1', storage, server.api, null)
    sync.record(snap('a', '2026-01-01T00:00:00Z'))
    await sync.flush()
    expect(server.api.puts).toBe(0)
    expect(sync.loadLocal()?.files[0]?.content).toBe('a')
  })

  it('migrates a device draft to a new account on first sign-in', async () => {
    const storage = memoryStorage()
    new ProjectDraftSync('p1', storage, null, null).saveLocal(snap('anon', '2026-01-01T00:00:00Z'))
    const server = fakeServer()
    const result = await new ProjectDraftSync('p1', storage, server.api, 'u1').reconcile()
    expect(result.snapshot?.files[0]?.content).toBe('anon')
    expect(server.read()?.snapshot.files[0]?.content).toBe('anon')
  })

  it('debounces server writes and sends only the latest snapshot', async () => {
    vi.useFakeTimers()
    const server = fakeServer()
    const sync = new ProjectDraftSync('p1', memoryStorage(), server.api, 'u1', 1000)
    await sync.reconcile()
    for (const value of ['a', 'ab', 'abc']) sync.record(snap(value, new Date().toISOString()))
    expect(server.api.puts).toBe(0)
    await vi.advanceTimersByTimeAsync(1000)
    expect(server.api.puts).toBe(1)
    expect(server.read()?.snapshot.files[0]?.content).toBe('abc')
    vi.useRealTimers()
  })

  it('adopts a newer account draft and keeps unsynced local work for recovery', async () => {
    const storage = memoryStorage()
    const server = fakeServer()
    const deviceA = new ProjectDraftSync('p1', storage, server.api, 'u1')
    deviceA.record(snap('v1', '2026-01-01T00:00:00Z'))
    await deviceA.flush()
    await deviceA.reconcile()
    // Another device saves v2 later; this device edits offline before it.
    server.write({ version: 2, snapshot: snap('other-device', '2026-01-03T00:00:00Z'), updatedAt: '2026-01-03T00:00:00Z' })
    deviceA.saveLocal(snap('offline-edit', '2026-01-02T00:00:00Z'))
    const result = await deviceA.reconcile()
    expect(result.snapshot?.files[0]?.content).toBe('other-device')
    expect(result.recovered?.reason).toBe('server-newer')
    expect(deviceA.loadRecovery()?.files[0]?.content).toBe('offline-edit')
  })

  it('resolves a stale write (409) by re-reading the account draft', async () => {
    const storage = memoryStorage()
    const server = fakeServer({ version: 1, snapshot: snap('base', '2026-01-01T00:00:00Z'), updatedAt: '2026-01-01T00:00:00Z' })
    const sync = new ProjectDraftSync('p1', storage, server.api, 'u1')
    await sync.reconcile()
    server.write({ version: 5, snapshot: snap('elsewhere', '2026-01-01T00:00:00Z'), updatedAt: '2026-01-01T00:00:00Z' })
    sync.record(snap('mine-newer', '2026-02-01T00:00:00Z'))
    await sync.flush()
    expect(server.read()?.snapshot.files[0]?.content).toBe('mine-newer')
    expect(server.read()?.version).toBe(6)
    expect(sync.loadRecovery()?.files[0]?.content).toBe('elsewhere')
  })

  it('reports offline without losing the pending snapshot', async () => {
    const storage = memoryStorage()
    const api: ProjectDraftApi = { get: async () => null, put: async () => { throw new TypeError('network down') } }
    const sync = new ProjectDraftSync('p1', storage, api, 'u1')
    const statuses: string[] = []
    sync.onStatus((status) => statuses.push(status))
    sync.record(snap('x', '2026-01-01T00:00:00Z'))
    await sync.flush()
    expect(sync.getStatus()).toBe('offline')
    expect(sync.loadLocal()?.files[0]?.content).toBe('x')
  })
})
