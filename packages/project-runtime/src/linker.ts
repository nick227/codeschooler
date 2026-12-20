import { parse as acornParse, type Node, type Program } from 'acorn'
import { joinProjectPath, normalizeProjectPath, PathError } from './paths'
import type { VirtualFileSystem } from './vfs'
import { VIRTUAL_SERVER_SOURCE, VIRTUAL_SERVER_SPECIFIER } from './virtualServer'

export class ModuleResolutionError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ModuleResolutionError'
  }
}

export interface LinkResult {
  /** Single classic script that registers modules and exposes entry exports on globalThis. */
  source: string
  entryPath: string
  modulePaths: string[]
  /** 1-based line in `source` where each learner module's first source line appears. */
  lineMap: Array<{ path: string; startLine: number; lineCount: number }>
}

export interface LinkOptions {
  /** Built-in module sources keyed by specifier (for example `virtual:server`). */
  builtins?: Record<string, string>
  /**
   * Simulated full-stack mode: registers `virtual:server`, routes client
   * `fetch()` to the connected app, and enforces the client/server boundary.
   */
  virtualApi?: boolean
  /** Server module required (and its `app` export connected) before the entry. */
  serverEntry?: string
  /** Options passed to `connect(app, options)` for the auto-connected server. */
  connectOptions?: { latencyMs?: number; log?: boolean }
  /** Whose exports become globals: the entry (default) or nothing. */
  exposeEntryExports?: boolean
}

interface ImportBinding {
  imported: string
  local: string
}

interface ParsedModule {
  path: string
  bodyWithoutModuleSyntax: string
  imports: Array<{ from: string; bindings: ImportBinding[]; namespace?: string }>
  exportNames: Array<{ exported: string; local: string }>
  defaultExportName: string | null
}

const SERVER_PREFIX = '/server/'
const SHARED_PREFIX = '/shared/'
const HARNESS_PREFIX = '/__checks__/'

/**
 * Link relative ESM modules into one classic script for Worker / QuickJS / DOM eval parity.
 * Supports named/default/namespace `import` and declaration/specifier `export`.
 * Bare specifiers (npm) are rejected — network deps stay disabled by default.
 */
export function linkProjectModules(vfs: VirtualFileSystem, entryPath: string, options: LinkOptions = {}): LinkResult {
  const entry = normalizeProjectPath(entryPath)
  const builtins = { ...(options.builtins ?? {}) }
  if (options.virtualApi) builtins[VIRTUAL_SERVER_SPECIFIER] = VIRTUAL_SERVER_SOURCE
  const ordered: string[] = []
  const visiting = new Set<string>()
  const parsed = new Map<string, ParsedModule>()

  const visit = (path: string) => {
    if (parsed.has(path)) return
    if (visiting.has(path)) {
      throw new ModuleResolutionError(`Circular import involving ${path}`)
    }
    visiting.add(path)
    let source: string
    if (Object.prototype.hasOwnProperty.call(builtins, path)) {
      source = builtins[path]!
    } else {
      try {
        source = vfs.readFile(path)
      } catch {
        throw new ModuleResolutionError(`Cannot resolve module ${path}`)
      }
    }
    if (path.endsWith('.json') && !Object.prototype.hasOwnProperty.call(builtins, path)) {
      // JSON modules: validated here, then exposed as a default export. The
      // text stays on the same lines so runtime errors map back to the file.
      try {
        JSON.parse(source)
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error)
        throw new ModuleResolutionError(`Invalid JSON in ${path}: ${message}`)
      }
      source = `export default ${source.trim() ? source : 'null'};`
    }
    const module = parseModule(path, source, builtins, (candidate) => vfs.has(candidate))
    for (const item of module.imports) {
      checkBoundary(path, item.from, options)
      visit(item.from)
    }
    visiting.delete(path)
    parsed.set(path, module)
    ordered.push(path)
  }

  if (options.virtualApi) visit(VIRTUAL_SERVER_SPECIFIER)
  const serverEntry = options.virtualApi && options.serverEntry ? normalizeProjectPath(options.serverEntry) : null
  if (serverEntry && vfs.has(serverEntry)) visit(serverEntry)
  visit(entry)

  const chunks: string[] = [
    'var __ct_modules = Object.create(null);',
    'function __ct_require(id) {',
    '  var mod = __ct_modules[id];',
    '  if (!mod) throw new Error("Module not found: " + id);',
    '  if (mod.__ready) return mod.exports;',
    '  if (mod.__loading) throw new Error("Circular import: " + id);',
    '  mod.__loading = true;',
    '  try { mod.factory(mod.exports, __ct_require, mod); }',
    '  catch (error) {',
    '    mod.__loading = false;',
    '    if (error && typeof error === "object" && !error.__ct_module && id.indexOf("virtual:") !== 0) {',
    '      try { error.__ct_module = id; error.message = String(error.message) + " (while loading " + id + ")"; } catch (ignored) {}',
    '    }',
    '    throw error;',
    '  }',
    '  mod.__loading = false;',
    '  mod.__ready = true;',
    '  return mod.exports;',
    '}',
    'function __ct_register(id, factory) { __ct_modules[id] = { exports: {}, factory: factory, __ready: false, __loading: false }; }',
  ]
  if (options.virtualApi) {
    chunks.push(
      `function __ct_fetch(input, init) { return __ct_require(${JSON.stringify(VIRTUAL_SERVER_SPECIFIER)}).virtualFetch(input, init); }`,
      'var __ct_server_console = (function (base) {',
      '  function tag(method) { return function () { var args = Array.prototype.slice.call(arguments); args.unshift("[server]"); return base[method].apply(base, args); }; }',
      '  return { log: tag("log"), info: tag("info"), warn: tag("warn"), error: tag("error") };',
      '})(console);',
    )
  }

  const lineMap: LinkResult['lineMap'] = []
  for (const path of ordered) {
    const module = parsed.get(path)
    if (!module) throw new ModuleResolutionError(`Internal linker miss for ${path}`)
    const isBuiltin = Object.prototype.hasOwnProperty.call(builtins, path)
    chunks.push(`__ct_register(${JSON.stringify(path)}, function(exports, require, module) {`)
    chunks.push('  var document = globalThis.document;')
    if (options.virtualApi && !isBuiltin) {
      if (path.startsWith(SERVER_PREFIX)) chunks.push('  var console = __ct_server_console;')
      else chunks.push('  var fetch = __ct_fetch;')
    }
    for (const item of module.imports) {
      if (item.namespace) {
        chunks.push(`  var ${item.namespace} = require(${JSON.stringify(item.from)});`)
      }
      for (const binding of item.bindings) {
        if (binding.imported === 'default') {
          chunks.push(`  var ${binding.local} = require(${JSON.stringify(item.from)}).default;`)
        } else {
          chunks.push(`  var ${binding.local} = require(${JSON.stringify(item.from)})[${JSON.stringify(binding.imported)}];`)
        }
      }
    }
    if (!isBuiltin) {
      lineMap.push({ path, startLine: lineCountOf(chunks) + 1, lineCount: countNewlines(module.bodyWithoutModuleSyntax) + 1 })
    }
    chunks.push(module.bodyWithoutModuleSyntax)
    for (const { exported, local } of module.exportNames) {
      chunks.push(`  exports[${JSON.stringify(exported)}] = ${local};`)
    }
    if (module.defaultExportName) {
      chunks.push(`  exports.default = ${module.defaultExportName};`)
    }
    chunks.push('});')
  }

  if (options.virtualApi) chunks.push(`__ct_require(${JSON.stringify(VIRTUAL_SERVER_SPECIFIER)});`)
  if (serverEntry && parsed.has(serverEntry)) {
    chunks.push(
      `var __ct_server_exports = __ct_require(${JSON.stringify(serverEntry)});`,
      'var __ct_server_app = __ct_server_exports.app || __ct_server_exports.default;',
      `if (__ct_server_app && typeof __ct_server_app.handle === "function") { __ct_require(${JSON.stringify(VIRTUAL_SERVER_SPECIFIER)}).connect(__ct_server_app, ${JSON.stringify(options.connectOptions ?? {})}); }`,
    )
  }
  chunks.push(`var __ct_entry = __ct_require(${JSON.stringify(entry)});`)
  if (options.exposeEntryExports !== false) {
    chunks.push('for (var __ct_key in __ct_entry) { if (Object.prototype.hasOwnProperty.call(__ct_entry, __ct_key)) { globalThis[__ct_key] = __ct_entry[__ct_key]; } }')
  }

  const modulePaths = ordered.filter((path) => !Object.prototype.hasOwnProperty.call(builtins, path))
  return { source: chunks.join('\n'), entryPath: entry, modulePaths, lineMap }
}

function lineCountOf(chunks: string[]): number {
  let lines = 0
  for (const chunk of chunks) lines += countNewlines(chunk) + 1
  return lines
}

/** Map a 1-based line in linked output back to `{ path, line }` in a learner file. */
export function mapLinkedLine(lineMap: LinkResult['lineMap'], line: number): { path: string; line: number } | null {
  for (const entry of lineMap) {
    if (line >= entry.startLine && line < entry.startLine + entry.lineCount) {
      return { path: entry.path, line: line - entry.startLine + 1 }
    }
  }
  return null
}

function checkBoundary(from: string, to: string, options: LinkOptions): void {
  if (to === VIRTUAL_SERVER_SPECIFIER) {
    if (!options.virtualApi) {
      throw new ModuleResolutionError(`${from} imports ${to}, but this project has no simulated server.`)
    }
    if (!from.startsWith(SERVER_PREFIX) && !from.startsWith(HARNESS_PREFIX)) {
      throw new ModuleResolutionError(
        `Client code cannot import ${to} (${from}). Call your API with fetch('/api/...') instead.`,
      )
    }
    return
  }
  if (to.startsWith('virtual:') && !from.startsWith(HARNESS_PREFIX)) {
    throw new ModuleResolutionError(`${to} is available to authored checks only (imported by ${from}).`)
  }
  if (!options.virtualApi || from.startsWith(HARNESS_PREFIX) || from.startsWith('virtual:')) return
  const fromServer = from.startsWith(SERVER_PREFIX)
  const toServer = to.startsWith(SERVER_PREFIX)
  if (!fromServer && toServer) {
    throw new ModuleResolutionError(
      `Client files cannot import server files (${from} → ${to}). Talk to the server with fetch().`,
    )
  }
  if (fromServer && !toServer && !to.startsWith(SHARED_PREFIX)) {
    throw new ModuleResolutionError(
      `Server files cannot import client files (${from} → ${to}). Move shared code into /shared/.`,
    )
  }
}

function parseModule(path: string, source: string, builtins: Record<string, string>, exists: (path: string) => boolean): ParsedModule {
  let ast: Program
  try {
    ast = acornParse(source, {
      ecmaVersion: 2022,
      sourceType: 'module',
      locations: true,
      ranges: true,
    }) as Program
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    throw new ModuleResolutionError(`Syntax error in ${path}: ${message}`)
  }

  const imports: ParsedModule['imports'] = []
  const exportNames: Array<{ exported: string; local: string }> = []
  let defaultExportName: string | null = null
  const removeRanges: Array<[number, number]> = []
  const replacements: Array<[number, number, string]> = []

  for (const node of ast.body) {
    if (node.type === 'ImportDeclaration') {
      const from = resolveSpecifier(path, String((node as ImportNode).source.value), builtins, exists)
      const bindings: ImportBinding[] = []
      let namespace: string | undefined
      for (const specifier of (node as ImportNode).specifiers) {
        if (specifier.type === 'ImportNamespaceSpecifier') {
          namespace = specifier.local.name
        } else if (specifier.type === 'ImportDefaultSpecifier') {
          bindings.push({ imported: 'default', local: specifier.local.name })
        } else if (specifier.type === 'ImportSpecifier') {
          bindings.push({
            imported: importedName(specifier.imported),
            local: specifier.local.name,
          })
        }
      }
      imports.push({ from, bindings, namespace })
      removeRanges.push([node.start, node.end])
      continue
    }

    if (node.type === 'ExportNamedDeclaration') {
      const exportNode = node as ExportNamedNode
      if (exportNode.source) {
        throw new ModuleResolutionError(`Re-exports (export … from) are not supported (${path}). Import the names, then export them.`)
      }
      if (exportNode.declaration) {
        const declared: string[] = []
        collectDeclarationNames(exportNode.declaration, declared)
        for (const name of declared) exportNames.push({ exported: name, local: name })
        removeRanges.push([node.start, exportNode.declaration.start])
      } else {
        for (const specifier of exportNode.specifiers) {
          const exported = importedName(specifier.exported)
          const local = importedName(specifier.local)
          if (exported === 'default') defaultExportName = local
          else exportNames.push({ exported, local })
        }
        removeRanges.push([node.start, node.end])
      }
      continue
    }

    if (node.type === 'ExportDefaultDeclaration') {
      const decl = (node as ExportDefaultNode).declaration
      if ((decl.type === 'FunctionDeclaration' || decl.type === 'ClassDeclaration') && decl.id) {
        defaultExportName = decl.id.name
        removeRanges.push([node.start, decl.start])
      } else {
        // `export default <expression>` / anonymous function or class.
        defaultExportName = '__ct_default'
        replacements.push([node.start, decl.start, 'var __ct_default = '])
      }
      continue
    }

    if (node.type === 'ExportAllDeclaration') {
      throw new ModuleResolutionError(`export * is not supported (${path}). Export the names you need explicitly.`)
    }
  }

  return {
    path,
    bodyWithoutModuleSyntax: stripRanges(source, [
      ...removeRanges.map(([start, end]) => [start, end, '\n'.repeat(countNewlines(source.slice(start, end)))] as [number, number, string]),
      ...replacements,
    ]),
    imports,
    exportNames: exportNames.filter((item, index) => exportNames.findIndex((other) => other.exported === item.exported) === index),
    defaultExportName,
  }
}

function resolveSpecifier(fromFile: string, specifier: string, builtins: Record<string, string>, exists: (path: string) => boolean): string {
  if (Object.prototype.hasOwnProperty.call(builtins, specifier)) return specifier
  if (specifier === VIRTUAL_SERVER_SPECIFIER) {
    throw new ModuleResolutionError(`${fromFile} imports ${specifier}, but this project has no simulated server.`)
  }
  if (specifier.startsWith('virtual:')) {
    throw new ModuleResolutionError(`Unknown built-in module "${specifier}" in ${fromFile}.`)
  }
  if (!specifier.startsWith('./') && !specifier.startsWith('../') && !specifier.startsWith('/')) {
    throw new ModuleResolutionError(
      `External dependency "${specifier}" is disabled in ${fromFile}. Use a relative import (./file.js).`,
    )
  }
  const base = fromFile.startsWith('virtual:') ? '/index.js' : fromFile
  try {
    const resolved = joinProjectPath(base, specifier)
    // TypeScript modules are imported the way tsc expects: `./store.js` finds
    // store.ts once it is compiled. A real .js file of that name wins.
    if (resolved.endsWith('.js') && !exists(resolved)) {
      const stem = resolved.slice(0, -3)
      for (const typescript of [`${stem}.ts`, `${stem}.tsx`]) if (exists(typescript)) return typescript
    }
    return resolved
  } catch (error) {
    if (error instanceof PathError) throw new ModuleResolutionError(`${error.message} (${specifier} in ${fromFile})`)
    throw error
  }
}

function countNewlines(text: string): number {
  let count = 0
  for (const char of text) if (char === '\n') count += 1
  return count
}

function stripRanges(source: string, ranges: Array<[number, number, string]>): string {
  if (ranges.length === 0) return source
  const sorted = [...ranges].sort((a, b) => b[0] - a[0])
  let out = source
  for (const [start, end, insert] of sorted) {
    out = out.slice(0, start) + insert + out.slice(end)
  }
  return out
}

function collectDeclarationNames(node: Node, names: string[]): void {
  if (node.type === 'FunctionDeclaration' || node.type === 'ClassDeclaration') {
    const id = (node as { id?: { name: string } }).id
    if (id) names.push(id.name)
    return
  }
  if (node.type === 'VariableDeclaration') {
    for (const declarator of (node as VariableDecl).declarations) collectPatternNames(declarator.id, names)
  }
}

function collectPatternNames(pattern: PatternNode | null | undefined, names: string[]): void {
  if (!pattern) return
  if (pattern.type === 'Identifier' && pattern.name) names.push(pattern.name)
  else if (pattern.type === 'ObjectPattern') {
    for (const property of pattern.properties ?? []) collectPatternNames(property.type === 'RestElement' ? property.argument : property.value, names)
  } else if (pattern.type === 'ArrayPattern') {
    for (const element of pattern.elements ?? []) collectPatternNames(element, names)
  } else if (pattern.type === 'AssignmentPattern') collectPatternNames(pattern.left, names)
  else if (pattern.type === 'RestElement') collectPatternNames(pattern.argument, names)
}

interface PatternNode {
  type: string
  name?: string
  properties?: Array<{ type: string; value?: PatternNode; argument?: PatternNode }>
  elements?: Array<PatternNode | null>
  left?: PatternNode
  argument?: PatternNode
}

function importedName(node: { type: string; name?: string; value?: string } | undefined): string {
  if (!node) return 'default'
  if (node.type === 'Identifier') return String(node.name)
  return String(node.value)
}

interface ImportNode extends Node {
  source: { value: string | number }
  specifiers: Array<{
    type: string
    local: { name: string }
    imported?: { type: string; name?: string; value?: string }
  }>
}

interface ExportNamedNode extends Node {
  declaration: Node | null
  source: { value: string } | null
  specifiers: Array<{
    local: { type: string; name?: string; value?: string }
    exported: { type: string; name?: string; value?: string }
  }>
}

interface ExportDefaultNode extends Node {
  declaration: Node & { id?: { name: string }; type: string }
}

interface VariableDecl extends Node {
  declarations: Array<{ id: PatternNode }>
}

export interface ModuleSyntaxDiagnostic {
  message: string
  line: number
  column: number
  offset: number
}

/** Parse one ES module for editor diagnostics (imports/exports allowed). */
export function checkModuleSyntax(source: string): ModuleSyntaxDiagnostic | null {
  try {
    acornParse(source, { ecmaVersion: 2022, sourceType: 'module', locations: true })
    return null
  } catch (error) {
    const err = error as { message?: string; loc?: { line: number; column: number }; pos?: number }
    return {
      message: String(err.message ?? 'Syntax error').replace(/\s*\(\d+:\d+\)$/, ''),
      line: err.loc?.line ?? 1,
      column: (err.loc?.column ?? 0) + 1,
      offset: err.pos ?? 0,
    }
  }
}
