import type { Status, Task } from './types.js'

export interface BoardState {
  load: 'loading' | 'ready' | 'failed'
  tasks: Task[]
  /** Why loading failed. */
  error: string
  /** A message about the last move, such as a move the server refused. */
  notice: string
}

export type BoardAction =
  | { type: 'loaded'; tasks: Task[] }
  | { type: 'failed'; error: string }
  | { type: 'moved'; id: string; status: Status }
  | { type: 'moveFailed'; id: string; status: Status; error: string }

export const INITIAL_BOARD: BoardState = { load: 'loading', tasks: [], error: '', notice: '' }

function withStatus(tasks: readonly Task[], id: string, status: Status): Task[] {
  return tasks.map((task) => (task.id === id ? { ...task, status } : task))
}

export function boardReducer(state: BoardState, action: BoardAction): BoardState {
  switch (action.type) {
    case 'loaded':
      return { ...state, load: 'ready', tasks: action.tasks, error: '' }
    case 'failed':
      return { ...state, load: 'failed', error: action.error }
    case 'moved':
      return { ...state, tasks: withStatus(state.tasks, action.id, action.status), notice: '' }
    case 'moveFailed': {
      // action.status is the status the task had before the move.
      const title = state.tasks.find((task) => task.id === action.id)?.title ?? action.id
      return { ...state, tasks: withStatus(state.tasks, action.id, action.status), notice: `Could not move "${title}": ${action.error}` }
    }
  }
}
