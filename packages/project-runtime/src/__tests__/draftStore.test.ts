import { describe, expect, it } from 'vitest'
import { createLocalProjectDraftStore } from '../draftStore'
import { PROJECT_LIMITS } from '../limits'

class MemoryStorage implements Storage {
  private data = new Map<string, string>()
  get length() { return this.data.size }
  clear() { this.data.clear() }
  getItem(key: string) { return this.data.get(key) ?? null }
  key(index: number) { return [...this.data.keys()][index] ?? null }
  removeItem(key: string) { this.data.delete(key) }
  setItem(key: string, value: string) { this.data.set(key, value) }
}

describe('createLocalProjectDraftStore', () => {
  it('round-trips a versioned project snapshot', () => {
    const store = createLocalProjectDraftStore(new MemoryStorage())
    const snapshot = {
      schemaVersion: PROJECT_LIMITS.schemaVersion,
      projectId: 'js-project-tip-calculator',
      contentRevision: 2,
      files: [{ path: '/js/calc.js', content: 'export function calculateTotal() {}' }],
      openPaths: ['/js/calc.js'],
      activePath: '/js/calc.js',
      updatedAt: '2026-12-12T00:00:00.000Z',
    }
    store.save(snapshot)
    expect(store.load('js-project-tip-calculator')).toEqual(snapshot)
  })
})
