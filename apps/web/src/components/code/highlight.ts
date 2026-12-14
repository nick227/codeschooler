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

const PARSERS: Record<string, Parser> = {
  javascript: javascriptLanguage.parser, js: javascriptLanguage.parser, mjs: javascriptLanguage.parser, cjs: javascriptLanguage.parser,
  json: javascriptLanguage.parser, jsx: jsxLanguage.parser,
  typescript: typescriptLanguage.parser, ts: typescriptLanguage.parser, tsx: tsxLanguage.parser,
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

/** Split source into lines of highlighted tokens. Unknown languages come back as plain text. */
export function highlightLines(source: string, language?: string): CodeLine[] {
  const parser = language ? PARSERS[language.toLowerCase()] : undefined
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
