import { Fragment } from 'react'
import { InlineCodeText } from '../../../components/InlineCodeText'
import { parseFencedBlocks } from '../../../utils/hintFormatting'

/** Renders fenced code blocks and inline code spans in authored prompts and hints; everything else is plain text. */
export function RichText({ text }: { text: string }) {
  const segments = parseFencedBlocks(text, {
    normalizeProse: false,
    detectBareCodeOnUnfenced: false,
  })
  return (
    <>
      {segments.map((segment, index) =>
        segment.kind === 'code' ? (
          <pre key={index} className="interview-code-block" tabIndex={0}>
            <code>{segment.code}</code>
          </pre>
        ) : (
          <Fragment key={index}>
            {index > 0 && segments[index - 1]?.kind === 'prose' ? '\n\n' : null}
            <InlineCodeText text={segment.text} codeClassName="interview-inline-code" />
          </Fragment>
        ),
      )}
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
