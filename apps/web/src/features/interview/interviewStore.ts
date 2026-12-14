import type { InterviewState } from '@code-trainer/interview-engine'
import type { InterviewScript } from '@code-trainer/sdk'

// On-device interview storage. Anonymous sessions live only here until the
// candidate chooses "Save to account". Signed-in sessions keep a local copy
// of the conversation state for instant resume; the server stays authoritative.

const PREFIX = 'code-trainer:interview:v1'
const INDEX_KEY = `${PREFIX}:index`
const MAX_LOCAL_SESSIONS = 20

export interface StoredInterview {
  id: string
  /** Local sessions only exist on this device; saved ones mirror a server session. */
  kind: 'local' | 'saved'
  script: InterviewScript
  state: InterviewState
  startedAt: string
  updatedAt: string
  activeDurationMs?: number
  /** Set when a local session has been saved to the account. */
  savedAs?: string
}

export interface StoredInterviewSummary {
  id: string
  kind: 'local' | 'saved'
  title: string
  blueprintId: string
  startedAt: string
  updatedAt: string
  completed: boolean
  answered: number
  total: number
  savedAs?: string
}

export const isLocalSessionId = (id: string) => id.startsWith('local-')
export const newLocalSessionId = () => `local-${crypto.randomUUID()}`

function read<T>(key: string): T | undefined {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : undefined
  } catch {
    return undefined
  }
}

function summarise(session: StoredInterview): StoredInterviewSummary {
  return {
    id: session.id,
    kind: session.kind,
    title: session.script.blueprint.title,
    blueprintId: session.script.blueprint.id,
    startedAt: session.startedAt,
    updatedAt: session.updatedAt,
    completed: session.state.phase === 'complete',
    answered: Object.values(session.state.evaluations).filter((evaluation) => evaluation.result !== 'skipped').length,
    total: session.script.steps.length,
    ...(session.savedAs ? { savedAs: session.savedAs } : {}),
  }
}

export const interviewStore = {
  load(id: string): StoredInterview | undefined {
    return read<StoredInterview>(`${PREFIX}:session:${id}`)
  },
  save(session: StoredInterview) {
    const updated = { ...session, updatedAt: new Date().toISOString() }
    try {
      localStorage.setItem(`${PREFIX}:session:${session.id}`, JSON.stringify(updated))
      const index = (read<StoredInterviewSummary[]>(INDEX_KEY) ?? []).filter((entry) => entry.id !== session.id)
      const next = [summarise(updated), ...index]
      for (const dropped of next.slice(MAX_LOCAL_SESSIONS)) localStorage.removeItem(`${PREFIX}:session:${dropped.id}`)
      localStorage.setItem(INDEX_KEY, JSON.stringify(next.slice(0, MAX_LOCAL_SESSIONS)))
    } catch {
      // Storage full or disabled: the session continues in memory.
    }
    return updated
  },
  list(): StoredInterviewSummary[] {
    return read<StoredInterviewSummary[]>(INDEX_KEY) ?? []
  },
  remove(id: string) {
    try {
      localStorage.removeItem(`${PREFIX}:session:${id}`)
      localStorage.setItem(INDEX_KEY, JSON.stringify(this.list().filter((entry) => entry.id !== id)))
    } catch { /* ignore */ }
  },
  markSaved(id: string, serverId: string) {
    const session = this.load(id)
    if (session) this.save({ ...session, savedAs: serverId })
  },
}

/** Interview code drafts never share Learn's draft keys. */
export const interviewDraftKey = (sessionId: string, itemId: string) => `code-trainer:interview-draft:v1:${sessionId}:${itemId}`

export function loadInterviewDraft(sessionId: string, itemId: string): string | undefined {
  try { return localStorage.getItem(interviewDraftKey(sessionId, itemId)) ?? undefined } catch { return undefined }
}

export function saveInterviewDraft(sessionId: string, itemId: string, source: string) {
  try { localStorage.setItem(interviewDraftKey(sessionId, itemId), source) } catch { /* ignore */ }
}
