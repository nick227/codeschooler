import type { ReactNode } from 'react'
import { CodeExcerpt } from './CodeExcerpt'
import { findUrls, parsePostSegments } from './riverFormat'

/** Post text as typed: line breaks kept, links clickable, fenced code blocks shown as code. No other Markdown. */
export function PostBody({ text, className }: { text: string; className?: string }) {
  const segments = parsePostSegments(text)
  if (segments.every((segment) => segment.type === 'text')) return <p className={className}>{linkify(text)}</p>
  return (
    <div className="river-post-body">
      {segments.map((segment, index) => segment.type === 'text'
        ? <p key={index} className={className}>{linkify(segment.text)}</p>
        : <CodeExcerpt key={index} code={segment.source} language={segment.language} />)}
    </div>
  )
}

function linkify(text: string): ReactNode[] {
  const out: ReactNode[] = []
  let rest = text
  for (const url of findUrls(text)) {
    const index = rest.indexOf(url)
    if (index < 0) continue
    if (index > 0) out.push(rest.slice(0, index))
    out.push(<a key={out.length} href={url} target="_blank" rel="noopener noreferrer nofollow ugc">{url.replace(/^https?:\/\//, '')}</a>)
    rest = rest.slice(index + url.length)
  }
  if (rest) out.push(rest)
  return out
}
