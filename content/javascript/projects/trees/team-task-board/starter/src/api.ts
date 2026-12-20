// Provided: the API client and the context that hands it to components.
// Every method returns a Result, except when its signal is aborted: then the
// promise rejects with an AbortError, the same way fetch does.
import { createContext, useContext } from 'react'
import type { Result, Status, Task } from './types.js'

export interface TaskApi {
  list(signal?: AbortSignal): Promise<Result<Task[]>>
  move(id: string, status: Status): Promise<Result<Task>>
  activity(id: string, signal?: AbortSignal): Promise<Result<string[]>>
}

type Fetch = (url: string, init?: RequestInit) => Promise<Response>

export function createTaskApi(fetch: Fetch): TaskApi {
  async function request<T>(url: string, read: (body: any) => T, init?: RequestInit): Promise<Result<T>> {
    try {
      const response = await fetch(url, init)
      const body = await response.json()
      if (!response.ok) return { ok: false, error: typeof body?.error === 'string' ? body.error : `Request failed (${response.status})` }
      return { ok: true, value: read(body) }
    } catch (error) {
      if ((error as Error)?.name === 'AbortError') throw error
      return { ok: false, error: 'The server could not be reached' }
    }
  }
  return {
    list: (signal) => request('/api/tasks', (body) => body.tasks as Task[], { signal }),
    move: (id, status) => request(`/api/tasks/${id}`, (body) => body as Task, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ status }),
    }),
    activity: (id, signal) => request(`/api/tasks/${id}/activity`, (body) => body.activity as string[], { signal }),
  }
}

export const TaskApiContext = createContext<TaskApi | null>(null)

/** The API from the nearest TaskApiContext provider. */
export function useTaskApi(): TaskApi {
  const api = useContext(TaskApiContext)
  if (!api) throw new Error('Wrap the board in <TaskApiContext.Provider value={api}>')
  return api
}
