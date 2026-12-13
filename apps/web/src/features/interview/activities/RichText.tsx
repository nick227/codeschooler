import { Fragment } from 'react'

/** Renders `inline code` spans in authored prompts; everything else is plain text. */
export function RichText({ text }: { text: string }) {
  const parts = text.split(/(`[^`]+`)/g)
  return (
    <>
      {parts.map((part, index) => part.startsWith('`') && part.endsWith('`') && part.length > 2
        ? <code key={index} className="interview-inline-code">{part.slice(1, -1)}</code>
        : <Fragment key={index}>{part}</Fragment>)}
    </>
  )
}

export function CodeBlock({ source, label = 'Code' }: { source: string; label?: string }) {
  return (
    <figure className="interview-code">
      <figcaption>{label}</figcaption>
      <pre tabIndex={0}><code>{source.replace(/\n$/, '')}</code></pre>
    </figure>
  )
}
