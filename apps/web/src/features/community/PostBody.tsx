import type { ReactNode } from 'react'
import { findUrls } from './riverFormat'

/** Post text exactly as typed: line breaks kept, links clickable. No Markdown, so the composer is the card. */
export function PostBody({ text, className }: { text: string; className?: string }) {
  return <p className={className}>{linkify(text)}</p>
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
