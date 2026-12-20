import { useEffect, useReducer } from 'react'
import { useTaskApi } from './api.js'
import { INITIAL_BOARD, boardReducer } from './boardReducer.js'
import type { Status, Task } from './types.js'

/** The board's state, plus a function that moves a task to another column. */
export function useBoard() {
  const api = useTaskApi()
  const [state, dispatch] = useReducer(boardReducer, INITIAL_BOARD)

  useEffect(() => {
    const controller = new AbortController()
    api
      .list(controller.signal)
      .then((result) => {
        if (result.ok) dispatch({ type: 'loaded', tasks: result.value })
        else dispatch({ type: 'failed', error: result.error })
      })
      .catch((error) => {
        // A cancelled request rejects with an AbortError: the board is gone, so do nothing.
        if (error.name !== 'AbortError') dispatch({ type: 'failed', error: 'The tasks could not be loaded' })
      })
    return () => controller.abort()
  }, [api])

  async function move(task: Task, status: Status): Promise<void> {
    // Optimistic: show the move now, then ask the server.
    dispatch({ type: 'moved', id: task.id, status })
    const result = await api.move(task.id, status)
    if (!result.ok) dispatch({ type: 'moveFailed', id: task.id, status: task.status, error: result.error })
  }

  return { state, move }
}
