import { useMemo, type ReactNode } from 'react'
import { classHighlighter, highlightCode } from '@lezer/highlight'
import { tsxLanguage } from '@codemirror/lang-javascript'
import { HIGHLIGHTED_LANGUAGES } from './riverFormat'

/**
 * Syntax-highlighted code for river cards; tsx parses JavaScript, TypeScript and JSX alike.
 * Other languages show as plain monospace, labelled when a language is given.
 */
export function CodeExcerpt({ code, maxLines, language }: { code: string; maxLines?: number; language?: string }) {
  const highlight = !language || HIGHLIGHTED_LANGUAGES.has(language)
  const lines = code.replace(/\r\n?/g, '\n').trimEnd().split('\n')
  const shown = maxLines ? lines.slice(0, maxLines).join('\n') : lines.join('\n')
  const truncated = Boolean(maxLines && lines.length > maxLines)
  const nodes = useMemo(() => {
    if (!highlight) return [shown]
    const out: ReactNode[] = []
    let key = 0
    highlightCode(
      shown,
      tsxLanguage.parser.parse(shown),
      classHighlighter,
      (text, classes) => { out.push(classes ? <span key={key++} className={classes}>{text}</span> : text) },
      () => { out.push('\n') },
    )
    return out
  }, [shown, highlight])
  return (
    <pre className={`river-code${truncated ? ' is-truncated' : ''}`} data-language={language}><code>{nodes}</code></pre>
  )
}
