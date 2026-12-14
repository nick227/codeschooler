export interface SymbolLocation {
  path: string
  line: number
}

/**
 * Extracts a bare JS identifier from inline code like `subtotalCents(cart)` or `pricing.apply`.
 * Returns null for paths, keywords, or multi-word expressions.
 */
export function extractSymbolName(label: string): string | null {
  const trimmed = label.trim()
  if (!trimmed || trimmed.includes('/')) return null
  const match = /^([A-Za-z_$][\w$]*)(?:\([^)]*\))?$/.exec(trimmed)
  if (!match) return null
  const name = match[1]!
  const keywords = new Set(['if', 'for', 'while', 'return', 'const', 'let', 'var', 'function', 'class', 'new', 'true', 'false', 'null', 'undefined'])
  return keywords.has(name) ? null : name
}

/** Finds the 1-based line where a function or variable is declared, prioritizing milestone focus files. */
export function findSymbolLocation(
  files: ReadonlyArray<{ path: string; content: string }>,
  focusPaths: readonly string[],
  rawLabel: string,
): SymbolLocation | null {
  const name = extractSymbolName(rawLabel)
  if (!name) return null
  const ordered = [
    ...files.filter((file) => focusPaths.includes(file.path)),
    ...files.filter((file) => !focusPaths.includes(file.path) && /\.(m?[jt]s|html?)$/.test(file.path)),
  ]
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const decl = new RegExp(`\\b(?:export\\s+(?:async\\s+)?function\\s+${escaped}|function\\s+${escaped}|(?:const|let|var)\\s+${escaped}\\s*=|${escaped}\\s*\\([^)]*\\)\\s*\\{)`)
  for (const file of ordered) {
    const lines = file.content.split(/\r?\n/)
    for (let index = 0; index < lines.length; index++) {
      if (decl.test(lines[index]!)) return { path: file.path, line: index + 1 }
    }
  }
  return null
}
