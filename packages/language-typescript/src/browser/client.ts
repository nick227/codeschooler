import type { CompileOptions, CompileResult, ProjectCompileOptions, ProjectCompileResult, ProjectSourceFile } from '../compile'
import type { CompileRequest, CompileResponse } from './worker'

let worker: Worker | undefined
let nextId = 1
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const pending = new Map<number, { resolve: (result: any) => void; reject: (error: Error) => void }>()

function compilerWorker(): Worker {
  if (worker) return worker
  // The compiler and its lib files load only when the first TypeScript code is checked.
  worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
  worker.onmessage = (event: MessageEvent<CompileResponse>) => {
    const request = pending.get(event.data.id)
    if (!request) return
    pending.delete(event.data.id)
    if ('result' in event.data) request.resolve(event.data.result)
    else request.reject(new Error(event.data.error))
  }
  worker.onerror = (event) => {
    const error = new Error(event.message || 'The TypeScript compiler failed to load.')
    for (const request of pending.values()) request.reject(error)
    pending.clear()
    worker?.terminate()
    worker = undefined
  }
  return worker
}

/** Type-checks and emits TypeScript in a background Worker. The code is never run there. */
export function compileTypeScript(source: string, options: CompileOptions = {}): Promise<CompileResult> {
  return new Promise((resolve, reject) => {
    const id = nextId++
    pending.set(id, { resolve, reject })
    compilerWorker().postMessage({ id, source, options } satisfies CompileRequest)
  })
}

/** Type-checks a project's files together and emits each TypeScript file, in the same background Worker. */
export function compileTypeScriptProject(files: ProjectSourceFile[], options: ProjectCompileOptions = {}): Promise<ProjectCompileResult> {
  return new Promise((resolve, reject) => {
    const id = nextId++
    pending.set(id, { resolve, reject })
    compilerWorker().postMessage({ id, kind: 'project', files, options } satisfies CompileRequest)
  })
}
