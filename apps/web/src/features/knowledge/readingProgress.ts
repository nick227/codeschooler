/**
 * Reading activity for Knowledge lessons (docs/33): visits, where the reader
 * left off, and whether they marked the lesson read. Signed-in readers keep it
 * on the server; guests keep it on this device until they sign in, when
 * syncLocalReading hands it over. It is never treated as understanding:
 * question results come from answers only.
 */

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3001'
const PREFIX = 'code-trainer:knowledge-reading:v1:'

export interface Reading {
  lessonId: string
  revision: number
  position?: string
  visits: number
  firstVisitedAt: string
  lastVisitedAt: string
  readAt?: string
}

export interface ReadingUpdate {
  revision: number
  position?: string
  visits?: number
  read?: boolean
}

export interface QuestionProgress {
  questionId: string
  status: 'correct' | 'incorrect' | 'unanswered'
  /** For a correct question: the learner's latest correct selection and its explanation, to show again. */
  review?: { selected: string[]; explanation: string; expected?: string[]; feedback?: Record<string, string> }
  attempts: number
  corrected: boolean
}

export interface LessonProgress {
  lessonId: string
  reading?: Reading
  questions: QuestionProgress[]
  completed: boolean
}

function storage(): Storage | undefined {
  try { return window.localStorage } catch { return undefined }
}

export function readLocalReading(lessonId: string): Reading | undefined {
  const raw = storage()?.getItem(PREFIX + lessonId)
  if (!raw) return undefined
  try { return JSON.parse(raw) as Reading } catch { return undefined }
}

/** The same merge rules as the server: visits add, the newest position wins, the first read time is kept. */
export function recordLocalReading(lessonId: string, update: ReadingUpdate, now = new Date()): Reading {
  const at = now.toISOString()
  const existing = readLocalReading(lessonId)
  const next: Reading = {
    lessonId,
    revision: update.revision,
    position: update.position ?? existing?.position,
    visits: (existing?.visits ?? 0) + (update.visits ?? 0),
    firstVisitedAt: existing?.firstVisitedAt ?? at,
    lastVisitedAt: at,
    readAt: update.read === undefined ? existing?.readAt : update.read ? existing?.readAt ?? at : undefined,
  }
  storage()?.setItem(PREFIX + lessonId, JSON.stringify(next))
  return next
}

export function localReadings(): Reading[] {
  const store = storage()
  if (!store) return []
  const found: Reading[] = []
  for (let index = 0; index < store.length; index += 1) {
    const key = store.key(index)
    if (!key?.startsWith(PREFIX)) continue
    const reading = readLocalReading(key.slice(PREFIX.length))
    if (reading) found.push(reading)
  }
  return found
}

export async function saveReading(lessonId: string, update: ReadingUpdate & { at?: string }): Promise<Reading> {
  const response = await fetch(`${API_URL}/knowledge-lessons/${encodeURIComponent(lessonId)}/reading`, {
    method: 'PUT', credentials: 'include', headers: { 'content-type': 'application/json' }, body: JSON.stringify(update),
  })
  if (!response.ok) throw new Error(`Reading progress was not saved (${response.status})`)
  return (await response.json() as { data: Reading }).data
}

/** Every lesson this signed-in reader has opened, most recently read first. */
export async function fetchReadings(): Promise<Reading[]> {
  const response = await fetch(`${API_URL}/knowledge-reading`, { credentials: 'include' })
  if (!response.ok) throw new Error(`Reading activity unavailable (${response.status})`)
  return (await response.json() as { data: { items: Reading[] } }).data.items
}

/** This device's reading records, most recently read first. */
export function localReadingsByRecency(): Reading[] {
  return localReadings().sort((a, b) => b.lastVisitedAt.localeCompare(a.lastVisitedAt))
}

export async function fetchLessonProgress(lessonId: string): Promise<LessonProgress> {
  const response = await fetch(`${API_URL}/knowledge-lessons/${encodeURIComponent(lessonId)}/progress`, { credentials: 'include' })
  if (!response.ok) throw new Error(`Progress unavailable (${response.status})`)
  return (await response.json() as { data: LessonProgress }).data
}

/**
 * After signing in, move this device's reading records to the account. Each
 * is merged on the server and removed here only once it is saved; a lesson
 * that no longer exists is dropped.
 */
export async function syncLocalReading(): Promise<void> {
  for (const reading of localReadings()) {
    try {
      await saveReading(reading.lessonId, {
        revision: reading.revision, position: reading.position, visits: reading.visits,
        ...(reading.readAt ? { read: true, at: reading.readAt } : { at: reading.lastVisitedAt }),
      })
      storage()?.removeItem(PREFIX + reading.lessonId)
    } catch (error) {
      if (error instanceof Error && /\((404|400)\)/.test(error.message)) storage()?.removeItem(PREFIX + reading.lessonId)
    }
  }
}
