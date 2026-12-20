import { useMemo, type ReactNode } from 'react'
import { classHighlighter, highlightCode } from '@lezer/highlight'
import { tsxLanguage } from '@codemirror/lang-javascript'

/** Syntax-highlighted code for river cards; tsx parses JavaScript, TypeScript and JSX alike. */
export function CodeExcerpt({ code, maxLines }: { code: string; maxLines?: number }) {
  const lines = code.replace(/\r\n?/g, '\n').trimEnd().split('\n')
  const shown = maxLines ? lines.slice(0, maxLines).join('\n') : lines.join('\n')
  const truncated = Boolean(maxLines && lines.length > maxLines)
  const nodes = useMemo(() => {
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
  }, [shown])
  return (
    <pre className={`river-code${truncated ? ' is-truncated' : ''}`}><code>{nodes}</code></pre>
  )
}
