import type { Task } from './types.js'

export interface BoardState {
  load: 'loading' | 'ready' | 'failed'
  tasks: Task[]
  /** Why loading failed. */
  error: string
  /** A message about the last move, such as a move the server refused. */
  notice: string
}

// TODO (milestone 3): add a 'moved' action and a 'moveFailed' action.
export type BoardAction =
  | { type: 'loaded'; tasks: Task[] }
  | { type: 'failed'; error: string }

export const INITIAL_BOARD: BoardState = { load: 'loading', tasks: [], error: '', notice: '' }

export function boardReducer(state: BoardState, action: BoardAction): BoardState {
  switch (action.type) {
    case 'loaded':
      return { ...state, load: 'ready', tasks: action.tasks, error: '' }
    case 'failed':
      return { ...state, load: 'failed', error: action.error }
  }
}
