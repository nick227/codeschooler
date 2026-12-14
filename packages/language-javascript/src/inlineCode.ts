import { parse as acornParse, parseExpressionAt } from 'acorn'

/**
 * Code inside prose. A short expression such as `console.log(7 >= 7)` or
 * `[1, 2].map(fn)` reads well inline. A program (several statements, or a
 * function or control-flow block) does not: inline it collapses onto one line,
 * and a screen reader or speech voice reads every symbol. Programs belong in a
 * question's `code` field or a fenced block.
 *
 * Content gate, transcript rendering and text-to-speech share this one
 * definition so they agree on what counts as a program.
 */

export type ProseSegment =
  | { kind: 'text'; text: string }
  | { kind: 'inline'; code: string }
  | { kind: 'fence'; code: string; language?: string; label?: string }

/**
 * ```lang optional label\n code ``` (the label, e.g. a file path, needs the
 * newline after it), or a one-line fence such as ```x()```, which has no language.
 */
const FENCE = /```([\w+-]*)(?:[^\S\n]+([^\n`]*?))?[^\S\n]*\n([\s\S]*?)\n?[^\S\n]*```|```[^\S\n]*([\s\S]*?)[^\S\n]*```/g
const INLINE = /(``(?:[^`\n]|`(?!`))+``|`([^`\n]+)`)/g

function unwrapInlineMatch(match: RegExpExecArray): string {
  if (match[2] !== undefined) return match[2]
  const inner = match[1]!.slice(2, -2)
  if (inner.length >= 2 && inner.startsWith(' ') && inner.endsWith(' ') && inner.trim().length > 0) {
    return inner.slice(1, -1)
  }
  return inner
}

/** Split prose into text, `inline code` and ```fenced``` blocks. */
export function splitProse(text: string): ProseSegment[] {
  const segments: ProseSegment[] = []
  const pushInline = (chunk: string) => {
    let last = 0
    for (const match of chunk.matchAll(INLINE)) {
      if (match.index > last) segments.push({ kind: 'text', text: chunk.slice(last, match.index) })
      segments.push({ kind: 'inline', code: unwrapInlineMatch(match) })
      last = match.index + match[0].length
    }
    if (last < chunk.length) segments.push({ kind: 'text', text: chunk.slice(last) })
  }
  let last = 0
  for (const match of text.matchAll(FENCE)) {
    if (match.index > last) pushInline(text.slice(last, match.index))
    const multiline = match[3] !== undefined
    const language = multiline ? match[1] : undefined
    const label = multiline ? match[2]?.trim() : undefined
    segments.push({ kind: 'fence', code: multiline ? match[3]! : match[4]!, ...(language ? { language } : {}), ...(label ? { label } : {}) })
    last = match.index + match[0].length
  }
  if (last < text.length) pushInline(text.slice(last))
  return segments
}

interface AstNode { type: string; [key: string]: unknown }

const CONTROL_FLOW = new Set([
  'IfStatement', 'ForStatement', 'ForInStatement', 'ForOfStatement', 'WhileStatement',
  'DoWhileStatement', 'TryStatement', 'SwitchStatement', 'ClassDeclaration', 'ClassExpression',
])
const FUNCTIONS = new Set(['FunctionDeclaration', 'FunctionExpression', 'ArrowFunctionExpression'])
/** Anything shorter fits comfortably on one line, e.g. `if (!input) return;` or `const a = 1; a++`. */
export const INLINE_PROGRAM_MIN_LENGTH = 40

const ACORN = { ecmaVersion: 'latest', sourceType: 'module', allowReturnOutsideFunction: true, allowAwaitOutsideFunction: true } as const

/** A single expression, e.g. `{ ok: true }` or `items.map((n) => n * 2)`; undefined if the text is not one. */
function parseExpression(code: string): AstNode | undefined {
  const wrapped = `(${code.replace(/;\s*$/, '')})`
  try {
    const node = parseExpressionAt(wrapped, 0, ACORN) as unknown as AstNode & { end: number }
    return node.end === wrapped.length ? node : undefined
  } catch {
    return undefined
  }
}

function parseProgram(code: string): (AstNode & { body: unknown[] }) | undefined {
  try {
    return acornParse(code, ACORN) as unknown as AstNode & { body: unknown[] }
  } catch {
    return undefined
  }
}

function walk(node: unknown, visit: (node: AstNode) => void) {
  if (!node || typeof node !== 'object') return
  if (Array.isArray(node)) { for (const child of node) walk(child, visit); return }
  const ast = node as AstNode
  if (typeof ast.type !== 'string') return
  visit(ast)
  for (const key of Object.keys(ast)) {
    if (key === 'type' || key === 'start' || key === 'end' || key === 'loc') continue
    walk(ast[key], visit)
  }
}

function isStatement(type: string): boolean {
  if (type === 'BlockStatement' || type === 'EmptyStatement') return false
  return type.endsWith('Statement') || (type.endsWith('Declaration') && !type.startsWith('Import') && !type.startsWith('Export'))
}

/**
 * True when inline code is a program rather than a short expression or term.
 * A program is at least INLINE_PROGRAM_MIN_LENGTH characters and has two or
 * more top-level statements, three or more statements in all (function bodies
 * included), or a block-bodied function or control-flow block. An object
 * literal such as `{ ok: true }` is an expression, not a program; text that
 * does not parse (a fragment, a type, prose) is not a program.
 */
export function isEmbeddedProgram(code: string): boolean {
  const trimmed = code.trim()
  if (trimmed.length < INLINE_PROGRAM_MIN_LENGTH || !/[;{]/.test(trimmed)) return false
  const expression = parseExpression(trimmed)
  const program = expression ? undefined : parseProgram(trimmed)
  if (!expression && !program) return false
  let statements = 0
  let block = false
  walk(expression ?? program, (node) => {
    if (isStatement(node.type)) statements++
    const body = node.body as AstNode | undefined
    // A one-line guard such as `if (!user) return 0;` reads fine; loops, try, switch and braced ifs do not.
    if (CONTROL_FLOW.has(node.type) && (node.type !== 'IfStatement' || (node.consequent as AstNode).type === 'BlockStatement')) block = true
    if (FUNCTIONS.has(node.type) && body?.type === 'BlockStatement' && (body.body as unknown[]).length > 0) block = true
  })
  const topLevel = program ? program.body.length : 0
  return topLevel >= 2 || statements >= 3 || block
}

/** Programs written inline in prose, for the content gate. Fenced blocks are not reported. */
export function findEmbeddedPrograms(text: string): string[] {
  return splitProse(text).flatMap((segment) => segment.kind === 'inline' && isEmbeddedProgram(segment.code) ? [segment.code] : [])
}
