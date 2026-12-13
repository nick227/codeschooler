import { PROJECT_LIMITS } from './limits'
import { normalizeProjectPath } from './paths'
import type { ProjectSnapshot } from './vfs'
import { assertLearnerFiles } from './project'

export interface ProjectDraftStore {
  load(projectId: string): ProjectSnapshot | null
  save(snapshot: ProjectSnapshot): void
  clear(projectId: string): void
}

export function assertValidSnapshot(snapshot: ProjectSnapshot): void {
  if (snapshot.schemaVersion !== PROJECT_LIMITS.schemaVersion) {
    throw new Error(`Unsupported project draft schemaVersion: ${snapshot.schemaVersion}`)
  }
  if (!snapshot.projectId) throw new Error('projectId is required')
  assertLearnerFiles(snapshot.files)
  for (const dir of snapshot.directories ?? []) normalizeProjectPath(dir)
  normalizeProjectPath(snapshot.activePath)
  for (const path of snapshot.openPaths) normalizeProjectPath(path)
}

/** localStorage-backed versioned JSON drafts. OPFS can replace this behind the same interface later. */
export interface StorageLike {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

export function createLocalProjectDraftStore(
  storage: StorageLike = (globalThis as { localStorage?: StorageLike }).localStorage as StorageLike,
): ProjectDraftStore {
  const prefix = 'code-trainer:project-draft:v1:'

  return {
    load(projectId: string): ProjectSnapshot | null {
      try {
        const raw = storage.getItem(`${prefix}${projectId}`)
        if (!raw) return null
        const snapshot = JSON.parse(raw) as ProjectSnapshot
        assertValidSnapshot(snapshot)
        return snapshot
      } catch {
        return null
      }
    },
    save(snapshot: ProjectSnapshot): void {
      assertValidSnapshot(snapshot)
      storage.setItem(`${prefix}${snapshot.projectId}`, JSON.stringify(snapshot))
    },
    clear(projectId: string): void {
      storage.removeItem(`${prefix}${projectId}`)
    },
  }
}
