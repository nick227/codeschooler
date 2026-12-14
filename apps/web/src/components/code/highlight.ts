import { javascriptLanguage, jsxLanguage, tsxLanguage, typescriptLanguage } from '@codemirror/lang-javascript'
import { classHighlighter, highlightCode } from '@lezer/highlight'
type Parser = typeof javascriptLanguage.parser

/**
 * Static syntax highlighting with the editor's own Lezer grammars, without
 * mounting an editor. `classHighlighter` emits stable `tok-*` classes that
 * code.css colours with the editor palette.
 */

export interface CodeToken { text: string; className?: string }
export type CodeLine = CodeToken[]

/** JavaScript is the platform language and already in the editor chunk: highlighted on first render. */
const PARSERS: Record<string, Parser> = {
  javascript: javascriptLanguage.parser, js: javascriptLanguage.parser, mjs: javascriptLanguage.parser, cjs: javascriptLanguage.parser,
  json: javascriptLanguage.parser, jsx: jsxLanguage.parser,
  typescript: typescriptLanguage.parser, ts: typescriptLanguage.parser, tsx: tsxLanguage.parser,
}

/** Other languages load on demand, once, the first time a block needs them. */
const LOADERS: Record<string, () => Promise<Parser>> = {
  python: () => import('@codemirror/lang-python').then((module) => module.pythonLanguage.parser),
  java: () => import('@codemirror/lang-java').then((module) => module.javaLanguage.parser),
  sql: () => import('@codemirror/lang-sql').then((module) => module.StandardSQL.language.parser),
  html: () => import('@codemirror/lang-html').then((module) => module.htmlLanguage.parser),
  css: () => import('@codemirror/lang-css').then((module) => module.cssLanguage.parser),
}
const ALIASES: Record<string, string> = { py: 'python', postgresql: 'sql', mysql: 'sql' }
const loading = new Map<string, Promise<Parser | undefined>>()

function canonical(language: string): string {
  const lower = language.toLowerCase()
  return ALIASES[lower] ?? lower
}

/** The parser if it is available now: JavaScript family, or a language already loaded. */
export function loadedParser(language?: string): Parser | undefined {
  if (!language) return undefined
  const key = canonical(language)
  return PARSERS[key]
}

/** Load a language's parser; resolves undefined for languages without one (shown as plain text). */
export function loadParser(language?: string): Promise<Parser | undefined> {
  if (!language) return Promise.resolve(undefined)
  const key = canonical(language)
  if (PARSERS[key]) return Promise.resolve(PARSERS[key])
  const loader = LOADERS[key]
  if (!loader) return Promise.resolve(undefined)
  let pending = loading.get(key)
  if (!pending) {
    pending = loader().then((parser) => { PARSERS[key] = parser; return parser }, () => { loading.delete(key); return undefined })
    loading.set(key, pending)
  }
  return pending
}

/** Whether a language has highlighting (now or after loading). */
export function hasHighlighting(language?: string): boolean {
  return Boolean(language && (PARSERS[canonical(language)] || LOADERS[canonical(language)]))
}

const NAMES: Record<string, string> = {
  javascript: 'JavaScript', js: 'JavaScript', mjs: 'JavaScript', cjs: 'JavaScript', jsx: 'JSX', json: 'JSON',
  typescript: 'TypeScript', ts: 'TypeScript', tsx: 'TSX', python: 'Python', py: 'Python', java: 'Java', sql: 'SQL',
  html: 'HTML', css: 'CSS', dockerfile: 'Dockerfile', bash: 'Shell', sh: 'Shell', text: 'Text',
}

export function languageName(language?: string): string {
  if (!language) return 'Code'
  return NAMES[language.toLowerCase()] ?? language
}

/**
 * Remove the indentation every line shares and surrounding blank lines, so a
 * block authored inside indented YAML or a fenced reply starts at column 0.
 * Tabs become two spaces to match the editor.
 */
export function normalizeSource(source: string): string {
  const lines = source.replace(/\r\n?/g, '\n').replace(/\t/g, '  ').split('\n')
  while (lines.length && !lines[0]!.trim()) lines.shift()
  while (lines.length && !lines[lines.length - 1]!.trim()) lines.pop()
  const indents = lines.filter((line) => line.trim()).map((line) => line.match(/^ */)![0].length)
  const shared = indents.length ? Math.min(...indents) : 0
  return lines.map((line) => line.slice(shared).trimEnd()).join('\n')
}

/**
 * Split source into lines of highlighted tokens with `parser`, or with the
 * language's parser if it is already available. Without one the lines come
 * back as plain text (a CodeBlock re-highlights once the language loads).
 */
export function highlightLines(source: string, language?: string, parser: Parser | undefined = loadedParser(language)): CodeLine[] {
  if (!parser) return source.split('\n').map((line) => (line ? [{ text: line }] : []))
  const lines: CodeLine[] = [[]]
  highlightCode(
    source,
    parser.parse(source),
    classHighlighter,
    (text, classes) => { lines[lines.length - 1]!.push(classes ? { text, className: classes } : { text }) },
    () => { lines.push([]) },
  )
  return lines
}
