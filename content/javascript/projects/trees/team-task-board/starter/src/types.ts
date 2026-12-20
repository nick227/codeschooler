// Provided: the shapes every file shares.
export type Status = 'todo' | 'doing' | 'done'

export const STATUSES: readonly Status[] = ['todo', 'doing', 'done']

export const STATUS_LABELS: Record<Status, string> = { todo: 'To do', doing: 'Doing', done: 'Done' }

export interface Task {
  id: string
  title: string
  status: Status
  assignee: string
}

/** A value, or an error message. Check ok before reading value. */
export type Result<T> = { ok: true; value: T } | { ok: false; error: string }
