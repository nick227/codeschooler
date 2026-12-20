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
    // TODO (milestone 3): move the task at once, then ask the server. If the
    // server refuses, put the task back and show why.
    void task
    void status
  }

  return { state, move }
}
