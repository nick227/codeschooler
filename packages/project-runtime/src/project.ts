import { reactLinkerModules } from '@code-trainer/language-react/modules'
import { virtualCssSource } from './cssChecks'
import { PROJECT_LIMITS } from './limits'
import { linkProjectModules, type LinkResult } from './linker'
import { normalizeProjectPath, PathError } from './paths'
import { validateProjectFiles, VirtualFileSystem, type ProjectFileEntry } from './vfs'

/** Authored check harness modules live here; learners can never write to it. */
export const CHECKS_PREFIX = '/__checks__/'
export const RESERVED_PREFIXES = [CHECKS_PREFIX, '/__runtime__/'] as const

export interface ProjectRuntimeCapabilities {
  /** Educational in-browser HTTP server (`virtual:server`), not Node.js. */
  virtualApi: boolean
  storage: false | 'local'
  timers: boolean
  network: false | string[]
  /** Libraries the runtime provides as modules, such as React (docs/40). */
  libraries?: Array<'react'>
}

/** The runtime-facing part of an application project definition. */
export interface ProjectRuntimeDefinition {
  projectId: string
  entry: { html: string; js: string; css: string[]; server?: string }
  capabilities: ProjectRuntimeCapabilities
  /** Authored, read-only harness modules under /__checks__/. */
  checkFiles: ProjectFileEntry[]
}

export interface ProjectEvaluationSource {
  source: string
  entryPath: string
  modulePaths: string[]
  lineMap: LinkResult['lineMap']
}

export function isReservedProjectPath(path: string): boolean {
  const normalized = normalizeProjectPath(path)
  return RESERVED_PREFIXES.some((prefix) => normalized === prefix.slice(0, -1) || normalized.startsWith(prefix))
}

/** Validate a learner-supplied file tree: caps, normalized paths, no reserved folders. */
export function assertLearnerFiles(files: ProjectFileEntry[]): void {
  if (!Array.isArray(files)) throw new PathError('Project files must be an array')
  for (const file of files) {
    if (!file || typeof file.path !== 'string' || typeof file.content !== 'string') {
      throw new PathError('Each project file needs a string path and content')
    }
    if (isReservedProjectPath(file.path)) {
      throw new PathError(`${file.path} is reserved for authored checks`)
    }
  }
  validateProjectFiles(files)
}

/** Learner files plus authored check harness files, for Judgment only. */
export function buildEvaluationVfs(definition: ProjectRuntimeDefinition, learnerFiles: ProjectFileEntry[]): VirtualFileSystem {
  assertLearnerFiles(learnerFiles)
  const vfs = new VirtualFileSystem([], { unbounded: true })
  for (const file of learnerFiles) vfs.writeFile(file.path, file.content)
  for (const file of definition.checkFiles) {
    if (!normalizeProjectPath(file.path).startsWith(CHECKS_PREFIX)) {
      throw new PathError(`Check file ${file.path} must live under ${CHECKS_PREFIX}`)
    }
    vfs.writeFile(file.path, file.content)
  }
  return vfs
}

/**
 * Build the classic script used for Judgment of one milestone. The same
 * function runs in the browser (Check) and on the server (authoritative
 * Submit), so both link an identical graph from the submitted files.
 */
export function resolveProjectEvaluationSource(
  definition: ProjectRuntimeDefinition,
  evaluatePath: string,
  learnerFiles: ProjectFileEntry[],
): ProjectEvaluationSource {
  const vfs = buildEvaluationVfs(definition, learnerFiles)
  const builtins: Record<string, string> = {
    [VIRTUAL_PROJECT_SPECIFIER]: virtualProjectSource(learnerFiles, definition.entry.html),
    [VIRTUAL_CSS_SPECIFIER]: virtualCssSource(),
  }
  if (definition.capabilities.timers) {
    builtins[VIRTUAL_TIMERS_SPECIFIER] = VIRTUAL_TIMERS_SOURCE
  }
  // React is loaded before the linked script by the evaluation host.
  Object.assign(builtins, libraryLinkerModules(definition.capabilities.libraries))
  const linked = linkProjectModules(vfs, evaluatePath, {
    builtins,
    virtualApi: definition.capabilities.virtualApi,
    serverEntry: definition.entry.server,
    connectOptions: { log: false },
  })
  return { source: linked.source, entryPath: linked.entryPath, modulePaths: linked.modulePaths, lineMap: linked.lineMap }
}

/**
 * Linker modules for the libraries an application opts into, keyed by the
 * bare specifier learners import ('react', 'react-dom/client', …). The
 * evaluation host and the preview load the libraries themselves first.
 */
export function libraryLinkerModules(libraries: readonly 'react'[] = []): Record<string, string> {
  return libraries.includes('react') ? reactLinkerModules() : {}
}

/** Harness-only view of learner markup/data files (`virtual:project`). */
export const VIRTUAL_PROJECT_SPECIFIER = 'virtual:project'
export const VIRTUAL_CSS_SPECIFIER = 'virtual:css'
export const VIRTUAL_TIMERS_SPECIFIER = 'virtual:timers'

const VIRTUAL_TIMERS_SOURCE = `
function timers() {
  if (!globalThis.__ct_timers) throw new Error("Deterministic timers are not enabled for this project.");
  return globalThis.__ct_timers;
}
export function now() { return timers().now(); }
export function advance(ms) { return timers().advance(ms); }
export function runPending() { return timers().runPending(); }
export function activeCount() { return timers().activeCount(); }
`

function virtualProjectSource(files: ProjectFileEntry[], htmlEntry: string): string {
  const readable: Record<string, string> = {}
  for (const file of files) {
    if (/\.(html?|css|json|md|txt)$/i.test(file.path)) readable[normalizeProjectPath(file.path)] = file.content
  }
  return `const FILES = ${JSON.stringify(readable)};
export function readFile(path) {
  if (!Object.prototype.hasOwnProperty.call(FILES, path)) throw new Error("Project file not found: " + path);
  return FILES[path];
}
export function hasFile(path) { return Object.prototype.hasOwnProperty.call(FILES, path); }
export function bodyHtml(path) {
  const html = readFile(path || ${JSON.stringify(normalizeProjectPath(htmlEntry))});
  const match = html.match(/<body[^>]*>([\\s\\S]*)<\\/body>/i);
  const body = match ? match[1] : html;
  return body.replace(/<script\\b[^>]*>[\\s\\S]*?<\\/script\\s*>/gi, "");
}
`
}

/** Apply ordered overlays (later files win) onto a base tree. Used for cumulative solutions. */
export function overlayProjectFiles(base: ProjectFileEntry[], ...overlays: ProjectFileEntry[][]): ProjectFileEntry[] {
  const files = new Map<string, string>()
  for (const file of base) files.set(normalizeProjectPath(file.path), file.content)
  for (const overlay of overlays) {
    for (const file of overlay) files.set(normalizeProjectPath(file.path), file.content)
  }
  return [...files.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([path, content]) => ({ path, content }))
}

export function projectSnapshotBytes(files: ProjectFileEntry[]): number {
  let total = 0
  for (const file of files) total += new TextEncoder().encode(file.content).length
  return total
}

export { PROJECT_LIMITS }
