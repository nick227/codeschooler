/// <reference lib="webworker" />
import { createTypeScriptCompiler, type CompileOptions, type CompileResult } from '../compile'
import type { TypeScriptEnvironment } from '../libFiles'

export interface CompileRequest {
  id: number
  source: string
  options: CompileOptions
}

export type CompileResponse = { id: number; result: CompileResult } | { id: number; error: string }

const libs: Record<string, string> = {}
const loaded = new Map<TypeScriptEnvironment, Promise<void>>()

/** Loads the lib files an environment needs. Each group is downloaded once. */
function loadLibs(environment: TypeScriptEnvironment): Promise<void> {
  let pending = loaded.get(environment)
  if (!pending) {
    const groups = [import('./libs/es'), environment === 'dom' ? import('./libs/dom') : import('./libs/webworker')]
    pending = Promise.all(groups).then((modules) => {
      for (const module of modules) Object.assign(libs, module.libs)
    })
    loaded.set(environment, pending)
  }
  return pending
}

const compile = createTypeScriptCompiler((fileName) => libs[fileName])

self.onmessage = async (event: MessageEvent<CompileRequest>) => {
  const { id, source, options } = event.data
  try {
    await loadLibs(options.environment ?? 'worker')
    self.postMessage({ id, result: compile(source, options) } satisfies CompileResponse)
  } catch (error) {
    self.postMessage({ id, error: error instanceof Error ? error.message : String(error) } satisfies CompileResponse)
  }
}
