import { parse as acornParse, type Node, type Program } from 'acorn'
import { joinProjectPath, normalizeProjectPath, PathError } from './paths'
import type { VirtualFileSystem } from './vfs'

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
}

interface ImportBinding {
  imported: string
  local: string
}

interface ParsedModule {
  path: string
  bodyWithoutModuleSyntax: string
  imports: Array<{ from: string; bindings: ImportBinding[]; namespace?: string }>
  exportNames: string[]
  defaultExportName: string | null
}

/**
 * Link relative ESM modules into one classic script for Worker / QuickJS / DOM eval parity.
 * Supports named `import`/`export` used by the Tip Calculator pilot.
 * Bare specifiers (npm) are rejected — network deps stay disabled by default.
 */
export function linkProjectModules(vfs: VirtualFileSystem, entryPath: string): LinkResult {
  const entry = normalizeProjectPath(entryPath)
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
    try {
      source = vfs.readFile(path)
    } catch {
      throw new ModuleResolutionError(`Cannot resolve module ${path}`)
    }
    const module = parseModule(path, source)
    for (const item of module.imports) visit(item.from)
    visiting.delete(path)
    parsed.set(path, module)
    ordered.push(path)
  }

  visit(entry)

  const chunks: string[] = [
    'var __ct_modules = Object.create(null);',
    'function __ct_require(id) {',
    '  var mod = __ct_modules[id];',
    '  if (!mod) throw new Error("Module not found: " + id);',
    '  if (mod.__ready) return mod.exports;',
    '  if (mod.__loading) throw new Error("Circular import: " + id);',
    '  mod.__loading = true;',
    '  mod.factory(mod.exports, __ct_require, mod);',
    '  mod.__loading = false;',
    '  mod.__ready = true;',
    '  return mod.exports;',
    '}',
    'function __ct_register(id, factory) { __ct_modules[id] = { exports: {}, factory: factory, __ready: false, __loading: false }; }',
  ]

  for (const path of ordered) {
    const module = parsed.get(path)
    if (!module) throw new ModuleResolutionError(`Internal linker miss for ${path}`)
    chunks.push(`__ct_register(${JSON.stringify(path)}, function(exports, require, module) {`)
    chunks.push('  var document = globalThis.document;')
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
    chunks.push(module.bodyWithoutModuleSyntax)
    for (const name of module.exportNames) {
      chunks.push(`  exports[${JSON.stringify(name)}] = ${name};`)
    }
    if (module.defaultExportName) {
      chunks.push(`  exports.default = ${module.defaultExportName};`)
    }
    chunks.push('});')
  }

  chunks.push(`var __ct_entry = __ct_require(${JSON.stringify(entry)});`)
  chunks.push('for (var __ct_key in __ct_entry) { if (Object.prototype.hasOwnProperty.call(__ct_entry, __ct_key)) { globalThis[__ct_key] = __ct_entry[__ct_key]; } }')

  return { source: chunks.join('\n'), entryPath: entry, modulePaths: ordered }
}

function parseModule(path: string, source: string): ParsedModule {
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
  const exportNames: string[] = []
  let defaultExportName: string | null = null
  const removeRanges: Array<[number, number]> = []

  for (const node of ast.body) {
    if (node.type === 'ImportDeclaration') {
      const from = resolveSpecifier(path, String((node as ImportNode).source.value))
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
        throw new ModuleResolutionError(`Re-exports are not supported in the pilot (${path})`)
      }
      if (exportNode.declaration) {
        collectDeclarationNames(exportNode.declaration, exportNames)
        removeRanges.push([node.start, exportNode.declaration.start])
      } else {
        for (const specifier of exportNode.specifiers) {
          exportNames.push(importedName(specifier.exported))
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
        throw new ModuleResolutionError(`Unsupported default export expression in ${path}`)
      }
      continue
    }

    if (node.type === 'ExportAllDeclaration') {
      throw new ModuleResolutionError(`export * is not supported in the pilot (${path})`)
    }
  }

  return {
    path,
    bodyWithoutModuleSyntax: stripRanges(source, removeRanges),
    imports,
    exportNames: [...new Set(exportNames)],
    defaultExportName,
  }
}

function resolveSpecifier(fromFile: string, specifier: string): string {
  if (!specifier.startsWith('./') && !specifier.startsWith('../') && !specifier.startsWith('/')) {
    throw new ModuleResolutionError(
      `External dependency "${specifier}" is disabled. Use a relative import (./file.js).`,
    )
  }
  try {
    return joinProjectPath(fromFile, specifier)
  } catch (error) {
    if (error instanceof PathError) throw new ModuleResolutionError(error.message)
    throw error
  }
}

function stripRanges(source: string, ranges: Array<[number, number]>): string {
  if (ranges.length === 0) return source
  const sorted = [...ranges].sort((a, b) => b[0] - a[0])
  let out = source
  for (const [start, end] of sorted) {
    out = out.slice(0, start) + out.slice(end)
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
    for (const declarator of (node as VariableDecl).declarations) {
      if (declarator.id.type === 'Identifier') names.push(String(declarator.id.name))
    }
  }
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
  declarations: Array<{ id: { type: string; name?: string } }>
}
