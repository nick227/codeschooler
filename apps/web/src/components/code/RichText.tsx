import { Fragment, type ReactNode } from 'react'
import { isEmbeddedProgram, splitProse } from '@code-trainer/language-javascript/src/inlineCode'
import { CodeBlock } from './CodeBlock'

export interface RichTextProps {
  text: string
  /**
   * `block` (default) shows ```fenced``` code and inline programs as code
   * blocks. `reference` is for conversational surfaces (captions,
   * transcripts): code is replaced by a short pointer to where it is shown.
   * `inline` keeps every span as an inline chip, for headings and paragraphs
   * that cannot hold a block (short notes such as skill references).
   */
  code?: 'block' | 'reference' | 'inline'
  /** Pointer text in `reference` mode. */
  reference?: string
  /** Custom rendering for short inline code (e.g. a file path that opens the file); undefined falls back to a code chip. */
  renderInline?: (code: string, key: number) => ReactNode | undefined
}

/**
 * Authored or generated prose: `inline code` chips, ```fenced``` blocks and,
 * for older or generated text, a program written inline. Short expressions
 * such as `console.log(7 >= 7)` stay inline.
 *
 * In `block` mode the result may contain block elements, so place it in a
 * div-like parent rather than a <p>.
 */
export function RichText({ text, code = 'block', reference = 'code on screen', renderInline }: RichTextProps) {
  const pointer = (key: number) => <span key={key} className="code-reference">{reference}</span>
  const segments = splitProse(text)
  // A whole line that is a bare program (an older transcript's code answer, say) is code too.
  if (code === 'reference' && segments.every((segment) => segment.kind === 'text') && isEmbeddedProgram(text)) return pointer(0)
  const isBlock = (at: number) => {
    const segment = segments[at]
    return code === 'block' && Boolean(segment) && (segment!.kind === 'fence' || (segment!.kind === 'inline' && isEmbeddedProgram(segment!.code)))
  }
  return (
    <>
      {segments.map((segment, index) => {
        if (segment.kind === 'text') {
          // A block already breaks the line: newlines next to it would add blank lines where white-space is preserved.
          let prose = segment.text
          if (isBlock(index - 1)) prose = prose.replace(/^\s*\n/, '')
          if (isBlock(index + 1)) prose = prose.replace(/\n\s*$/, '')
          return <Fragment key={index}>{prose}</Fragment>
        }
        if (code === 'inline') return renderInline?.(segment.code, index) ?? <code key={index} className="inline-code">{segment.code}</code>
        if (segment.kind === 'fence') {
          return code === 'reference' ? pointer(index) : <CodeBlock key={index} className="code-block--in-text" source={segment.code} language={segment.language ?? 'javascript'} {...(segment.label ? { label: segment.label } : segment.language ? {} : { label: 'Code' })} />
        }
        if (isEmbeddedProgram(segment.code)) {
          return code === 'reference' ? pointer(index) : <CodeBlock key={index} className="code-block--in-text" source={segment.code} language="javascript" />
        }
        return renderInline?.(segment.code, index) ?? <code key={index} className="inline-code">{segment.code}</code>
      })}
    </>
  )
}

/** True when text holds code that RichText shows as a block (or, in `reference` mode, as a pointer). */
export function containsCodeBlock(text: string): boolean {
  return splitProse(text).some((segment) => segment.kind === 'fence' || (segment.kind === 'inline' && isEmbeddedProgram(segment.code)))
}
