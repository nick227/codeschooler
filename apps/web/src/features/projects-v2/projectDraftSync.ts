import { assertValidSnapshot, type ProjectSnapshot } from '@code-trainer/project-runtime'

/**
 * Local-first project draft persistence with optional account sync.
 *
 * - Every edit is saved to this device immediately (debounced by the caller).
 * - Signed-in learners sync to the server after a quiet period, never per keystroke.
 * - Each server write names the version it replaces; a 409 means another tab or
 *   device saved first. The newest snapshot wins and the other one is kept in a
 *   recovery slot so nothing is silently lost.
 */

export interface ServerProjectDraft {
  version: number
  snapshot: ProjectSnapshot
  updatedAt: string
}

export interface ProjectDraftApi {
  get(projectId: string): Promise<ServerProjectDraft | null>
  put(projectId: string, snapshot: ProjectSnapshot, baseVersion: number | null): Promise<ServerProjectDraft>
}

export interface DraftStorage {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

export type SyncStatus = 'local' | 'syncing' | 'synced' | 'offline' | 'error'

interface SyncMeta {
  userId: string
  version: number
  /** updatedAt of the snapshot last confirmed by the server. */
  syncedUpdatedAt: string
}

export interface ReconcileResult {
  /** Snapshot the workspace should show. */
  snapshot: ProjectSnapshot | null
  /** Set when a different version was replaced; it is kept in the recovery slot. */
  recovered?: { reason: 'server-newer' | 'local-newer'; updatedAt: string }
}

const PREFIX = 'code-trainer:project-draft:v1:'
const META_PREFIX = 'code-trainer:project-draft-sync:v1:'
const RECOVERY_PREFIX = 'code-trainer:project-draft-recovery:v1:'

export class ProjectDraftSync {
  private status: SyncStatus = 'local'
  private timer: ReturnType<typeof setTimeout> | undefined
  private inFlight: Promise<void> | null = null
  private pending: ProjectSnapshot | null = null
  private listeners = new Set<(status: SyncStatus) => void>()

  constructor(
    private readonly projectId: string,
    private readonly storage: DraftStorage,
    private readonly api: ProjectDraftApi | null,
    private readonly userId: string | null,
    private readonly quietMs = 3000,
  ) {}

  onStatus(listener: (status: SyncStatus) => void): () => void {
    this.listeners.add(listener)
    listener(this.status)
    return () => this.listeners.delete(listener)
  }

  getStatus(): SyncStatus {
    return this.status
  }

  loadLocal(): ProjectSnapshot | null {
    return readSnapshot(this.storage, `${PREFIX}${this.projectId}`)
  }

  loadRecovery(): ProjectSnapshot | null {
    return readSnapshot(this.storage, `${RECOVERY_PREFIX}${this.projectId}`)
  }

  clearRecovery(): void {
    this.storage.removeItem(`${RECOVERY_PREFIX}${this.projectId}`)
  }

  /** Keep a copy that the learner can restore (used before reset and when a sync replaces local work). */
  saveRecovery(snapshot: ProjectSnapshot): void {
    this.storage.setItem(`${RECOVERY_PREFIX}${this.projectId}`, JSON.stringify(snapshot))
  }

  saveLocal(snapshot: ProjectSnapshot): void {
    assertValidSnapshot(snapshot)
    this.storage.setItem(`${PREFIX}${this.projectId}`, JSON.stringify(snapshot))
  }

  /** Persist locally now and schedule a quiet-period server write. */
  record(snapshot: ProjectSnapshot): void {
    this.saveLocal(snapshot)
    if (!this.canSync()) return
    this.pending = snapshot
    if (this.timer) clearTimeout(this.timer)
    this.timer = setTimeout(() => void this.flush(), this.quietMs)
  }

  /** Push any pending snapshot immediately (Check, milestone change, tab hidden). */
  async flush(): Promise<void> {
    if (this.timer) clearTimeout(this.timer)
    this.timer = undefined
    if (!this.canSync() || !this.pending) return this.inFlight ?? undefined
    if (this.inFlight) {
      await this.inFlight
      return this.flush()
    }
    const snapshot = this.pending
    this.pending = null
    this.inFlight = this.push(snapshot).finally(() => {
      this.inFlight = null
    })
    return this.inFlight
  }

  /**
   * First load for a signed-in learner: merge this device's draft with the
   * account draft. Also used after a 409. Anonymous drafts migrate here on sign-in.
   */
  async reconcile(): Promise<ReconcileResult> {
    const local = this.loadLocal()
    if (!this.canSync()) return { snapshot: local }
    this.setStatus('syncing')
    let server: ServerProjectDraft | null
    try {
      server = await this.api!.get(this.projectId)
    } catch {
      this.setStatus('offline')
      return { snapshot: local }
    }
    const meta = this.readMeta()

    if (!server) {
      if (local) {
        await this.push(local, null)
      } else {
        this.setStatus('synced')
      }
      return { snapshot: local }
    }

    if (!local) {
      this.adopt(server)
      return { snapshot: server.snapshot }
    }

    const localChangedSinceSync = !meta || meta.syncedUpdatedAt !== local.updatedAt
    const serverMovedOn = !meta || meta.version !== server.version
    if (!localChangedSinceSync) {
      this.adopt(server)
      return { snapshot: server.snapshot }
    }
    if (!serverMovedOn) {
      await this.push(local, server.version)
      return { snapshot: local }
    }
    // Both sides changed: newest wins, the other is kept for recovery.
    if (Date.parse(server.snapshot.updatedAt) >= Date.parse(local.updatedAt)) {
      this.saveRecovery(local)
      this.adopt(server)
      return { snapshot: server.snapshot, recovered: { reason: 'server-newer', updatedAt: local.updatedAt } }
    }
    this.saveRecovery(server.snapshot)
    await this.push(local, server.version)
    return { snapshot: local, recovered: { reason: 'local-newer', updatedAt: server.snapshot.updatedAt } }
  }

  dispose(): void {
    if (this.timer) clearTimeout(this.timer)
    this.listeners.clear()
  }

  private canSync(): boolean {
    return Boolean(this.api && this.userId)
  }

  private async push(snapshot: ProjectSnapshot, baseVersion: number | null = this.readMeta()?.version ?? null): Promise<void> {
    this.setStatus('syncing')
    try {
      const saved = await this.api!.put(this.projectId, snapshot, baseVersion)
      this.writeMeta({ userId: this.userId!, version: saved.version, syncedUpdatedAt: snapshot.updatedAt })
      this.setStatus('synced')
    } catch (error) {
      if ((error as { status?: number }).status === 409) {
        // Another tab/device saved first. Re-read and let reconcile pick the newest.
        const latest = this.loadLocal()
        const result = await this.reconcile()
        if (result.snapshot && latest && result.snapshot.updatedAt !== latest.updatedAt) {
          this.conflictListener?.(result)
        }
        return
      }
      this.pending = this.pending ?? snapshot
      this.setStatus((error as { status?: number }).status ? 'error' : 'offline')
    }
  }

  /** Called when a background 409 replaced what the workspace shows. */
  conflictListener: ((result: ReconcileResult) => void) | null = null

  private adopt(server: ServerProjectDraft): void {
    this.saveLocal(server.snapshot)
    this.writeMeta({ userId: this.userId!, version: server.version, syncedUpdatedAt: server.snapshot.updatedAt })
    this.setStatus('synced')
  }

  private readMeta(): SyncMeta | null {
    try {
      const raw = this.storage.getItem(`${META_PREFIX}${this.projectId}`)
      if (!raw) return null
      const meta = JSON.parse(raw) as SyncMeta
      return meta.userId === this.userId ? meta : null
    } catch {
      return null
    }
  }

  private writeMeta(meta: SyncMeta): void {
    this.storage.setItem(`${META_PREFIX}${this.projectId}`, JSON.stringify(meta))
  }

  private setStatus(status: SyncStatus): void {
    this.status = status
    for (const listener of this.listeners) listener(status)
  }
}

function readSnapshot(storage: DraftStorage, key: string): ProjectSnapshot | null {
  try {
    const raw = storage.getItem(key)
    if (!raw) return null
    const snapshot = JSON.parse(raw) as ProjectSnapshot
    assertValidSnapshot(snapshot)
    return snapshot
  } catch {
    return null
  }
}
