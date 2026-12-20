import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { HIGHLIGHTED_LANGUAGES } from './riverFormat'

type Highlighter = { parser: typeof import('@lezer/javascript').parser; highlightCode: typeof import('@lezer/highlight').highlightCode; classHighlighter: typeof import('@lezer/highlight').classHighlighter }

/**
 * The highlighter loads only when the first code block renders, so a river without code never downloads it.
 * It is the bare Lezer parser, not @codemirror/lang-javascript, which would pull in the whole editor core.
 */
let highlighter: Highlighter | undefined
let loading: Promise<Highlighter> | undefined
function loadHighlighter(): Promise<Highlighter> {
  loading ??= Promise.all([import('@lezer/javascript'), import('@lezer/highlight')]).then(([javascript, lezer]) => {
    highlighter = { parser: javascript.parser.configure({ dialect: 'ts jsx' }), highlightCode: lezer.highlightCode, classHighlighter: lezer.classHighlighter }
    return highlighter
  })
  return loading
}

/**
 * Code for river cards; tsx parses JavaScript, TypeScript and JSX alike. Shown as plain text until the
 * highlighter arrives. Other languages stay plain monospace, labelled when a language is given.
 */
export function CodeExcerpt({ code, maxLines, language, truncated: cut = false }: { code: string; maxLines?: number; language?: string; truncated?: boolean }) {
  const highlight = !language || HIGHLIGHTED_LANGUAGES.has(language)
  const [ready, setReady] = useState(Boolean(highlighter))
  const lines = code.replace(/\r\n?/g, '\n').trimEnd().split('\n')
  const shown = maxLines ? lines.slice(0, maxLines).join('\n') : lines.join('\n')
  const truncated = cut || Boolean(maxLines && lines.length > maxLines)

  useEffect(() => {
    if (!highlight || ready) return
    let active = true
    void loadHighlighter().then(() => { if (active) setReady(true) })
    return () => { active = false }
  }, [highlight, ready])

  const nodes = useMemo(() => {
    if (!highlight || !ready || !highlighter) return [shown]
    const { parser, highlightCode, classHighlighter } = highlighter
    const out: ReactNode[] = []
    let key = 0
    highlightCode(
      shown,
      parser.parse(shown),
      classHighlighter,
      (text, classes) => { out.push(classes ? <span key={key++} className={classes}>{text}</span> : text) },
      () => { out.push('\n') },
    )
    return out
  }, [shown, highlight, ready])
  return (
    <pre className={`river-code${truncated ? ' is-truncated' : ''}`} data-language={language}><code>{nodes}</code></pre>
  )
}
