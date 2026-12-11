export type ProgressStage = 'not_started' | 'in_progress' | 'completed'

export interface ItemProgress {
  stage: ProgressStage
  completedAt?: string
}

export interface GroupProgress {
  stage: ProgressStage
  completed: number
  inProgress: number
  total: number
  completedAt?: string
}

/** Short completion label, e.g. "Mar 11, 2026". */
export function formatCompletedAt(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
}

export function aggregateProgress(items: ItemProgress[]): GroupProgress {
  const total = items.length
  if (total === 0) return { stage: 'not_started', completed: 0, inProgress: 0, total: 0 }

  const completedItems = items.filter((item) => item.stage === 'completed')
  const completed = completedItems.length
  const inProgress = items.filter((item) => item.stage === 'in_progress').length
  const anyStarted = items.some((item) => item.stage !== 'not_started')

  if (completed === total) {
    const latest = completedItems
      .map((item) => item.completedAt)
      .filter((value): value is string => Boolean(value))
      .sort()
      .at(-1)
    return { stage: 'completed', completed, inProgress, total, completedAt: latest }
  }

  if (anyStarted || completed > 0) {
    return { stage: 'in_progress', completed, inProgress, total }
  }

  return { stage: 'not_started', completed: 0, inProgress: 0, total }
}
