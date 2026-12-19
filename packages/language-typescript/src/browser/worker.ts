/// <reference lib="webworker" />
import { createTypeScriptCompilers, type CompileOptions, type CompileResult, type ProjectCompileOptions, type ProjectCompileResult, type ProjectSourceFile } from '../compile'
import type { TypeScriptEnvironment } from '../libFiles'

export type CompileRequest =
  | { id: number; kind?: 'file'; source: string; options: CompileOptions }
  | { id: number; kind: 'project'; files: ProjectSourceFile[]; options: ProjectCompileOptions }

export type CompileResponse = { id: number; result: CompileResult | ProjectCompileResult } | { id: number; error: string }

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

const { compile, compileProject } = createTypeScriptCompilers((fileName) => libs[fileName])

self.onmessage = async (event: MessageEvent<CompileRequest>) => {
  const request = event.data
  const { id } = request
  try {
    if (request.kind === 'project') {
      await loadLibs(request.options.environment ?? 'dom')
      self.postMessage({ id, result: compileProject(request.files, request.options) } satisfies CompileResponse)
      return
    }
    await loadLibs(request.options.environment ?? 'worker')
    self.postMessage({ id, result: compile(request.source, request.options) } satisfies CompileResponse)
  } catch (error) {
    self.postMessage({ id, error: error instanceof Error ? error.message : String(error) } satisfies CompileResponse)
  }
}
