import { Fragment, type ReactNode } from 'react'

/**
 * A deliberately small Markdown subset rendered as React elements (never innerHTML):
 * paragraphs, "- " lists, ``` fences, `code`, **bold**, *italic* and [text](https://…) links.
 */
export function PostBody({ text, className }: { text: string; className?: string }) {
  return <div className={className}>{blocks(text)}</div>
}

function blocks(text: string): ReactNode[] {
  const out: ReactNode[] = []
  const parts = text.replace(/\r\n?/g, '\n').split(/^```[^\n]*\n?/m)
  parts.forEach((part, index) => {
    if (index % 2 === 1) {
      out.push(<pre key={`code-${index}`}><code>{part.replace(/\n$/, '')}</code></pre>)
      return
    }
    part.split(/\n{2,}/).forEach((block, blockIndex) => {
      const trimmed = block.trim()
      if (!trimmed) return
      const key = `${index}-${blockIndex}`
      const lines = trimmed.split('\n')
      if (lines.every((line) => /^\s*[-*]\s+/.test(line))) {
        out.push(<ul key={key}>{lines.map((line, lineIndex) => <li key={lineIndex}>{inline(line.replace(/^\s*[-*]\s+/, ''))}</li>)}</ul>)
        return
      }
      out.push(
        <p key={key}>
          {lines.map((line, lineIndex) => (
            <Fragment key={lineIndex}>{lineIndex > 0 ? <br /> : null}{inline(line)}</Fragment>
          ))}
        </p>,
      )
    })
  })
  return out
}

const INLINE = /(`[^`]+`|\*\*[^*]+\*\*|\*[^*\s][^*]*\*|\[[^\]]+\]\(https?:\/\/[^\s)]+\))/g

function inline(text: string): ReactNode[] {
  return text.split(INLINE).map((token, index) => {
    if (token.startsWith('`') && token.endsWith('`') && token.length > 1) return <code key={index}>{token.slice(1, -1)}</code>
    if (token.startsWith('**') && token.endsWith('**') && token.length > 4) return <strong key={index}>{token.slice(2, -2)}</strong>
    if (token.startsWith('*') && token.endsWith('*') && token.length > 2) return <em key={index}>{token.slice(1, -1)}</em>
    const link = /^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/.exec(token)
    if (link) return <a key={index} href={link[2]} target="_blank" rel="noopener noreferrer nofollow ugc">{link[1]}</a>
    return token
  })
}
