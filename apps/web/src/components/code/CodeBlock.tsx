import { useEffect, useMemo, useState } from 'react'
import { hasHighlighting, highlightLines, languageName, loadedParser, loadParser, normalizeSource } from './highlight'

export interface CodeBlockProps {
  source: string
  /**
   * Highlighted with the editor's Lezer grammars: JavaScript, TypeScript, JSX
   * and JSON at once; Python, Java, SQL, HTML and CSS after their grammar
   * loads on demand (plain text until then). Other languages stay plain.
   */
  language?: string
  /** Caption above the code; defaults to the language name. */
  label?: string
  className?: string
}

/**
 * Read-only code with the editor's typography and colours, line numbers and
 * its own horizontal scroll. Static markup: no editor is mounted. Line
 * numbers are aria-hidden and unselectable, so copying gives clean source.
 */
export function CodeBlock({ source, language, label, className }: CodeBlockProps) {
  const code = useMemo(() => normalizeSource(source), [source])
  const [parser, setParser] = useState(() => loadedParser(language))
  useEffect(() => {
    let current = true
    setParser(loadedParser(language))
    if (hasHighlighting(language) && !loadedParser(language)) void loadParser(language).then((loaded) => { if (current) setParser(() => loaded) })
    return () => { current = false }
  }, [language])
  const lines = useMemo(() => highlightLines(code, language, parser), [code, language, parser])
  const caption = label ?? languageName(language)
  const digits = String(lines.length).length
  return (
    <figure className={['code-block', className].filter(Boolean).join(' ')} data-language={language}>
      <figcaption className="code-block__caption">{caption}</figcaption>
      <div className="code-block__scroll" tabIndex={0} role="region" aria-label={`${caption}, ${lines.length} line${lines.length === 1 ? '' : 's'}`}>
        <pre className="code-block__pre" style={{ ['--code-block-digits' as string]: digits }}><code>
          {lines.map((tokens, index) => (
            <span key={index} className="code-block__line">
              <span className="code-block__number" aria-hidden="true">{index + 1}</span>
              <span className="code-block__text">
                {tokens.map((token, at) => token.className ? <span key={at} className={token.className}>{token.text}</span> : token.text)}
                {'\n'}
              </span>
            </span>
          ))}
        </code></pre>
      </div>
    </figure>
  )
}
