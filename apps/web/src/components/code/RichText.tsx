import { Fragment } from 'react'
import { isEmbeddedProgram, splitProse } from '@code-trainer/language-javascript/src/inlineCode'
import { CodeBlock } from './CodeBlock'

export interface RichTextProps {
  text: string
  /**
   * `block` (default) shows ```fenced``` code and inline programs as code
   * blocks. `reference` is for conversational surfaces (captions,
   * transcripts): code is replaced by a short pointer to where it is shown.
   */
  code?: 'block' | 'reference'
  /** Pointer text in `reference` mode. */
  reference?: string
}

/**
 * Authored or generated prose: `inline code` chips, ```fenced``` blocks and,
 * for older or generated text, a program written inline. Short expressions
 * such as `console.log(7 >= 7)` stay inline.
 *
 * In `block` mode the result may contain block elements, so place it in a
 * div-like parent rather than a <p>.
 */
export function RichText({ text, code = 'block', reference = 'code on screen' }: RichTextProps) {
  const pointer = (key: number) => <span key={key} className="code-reference">{reference}</span>
  return (
    <>
      {splitProse(text).map((segment, index) => {
        if (segment.kind === 'text') return <Fragment key={index}>{segment.text}</Fragment>
        if (segment.kind === 'fence') {
          return code === 'reference' ? pointer(index) : <CodeBlock key={index} className="code-block--in-text" source={segment.code} language={segment.language ?? 'javascript'} {...(segment.language ? {} : { label: 'Code' })} />
        }
        if (isEmbeddedProgram(segment.code)) {
          return code === 'reference' ? pointer(index) : <CodeBlock key={index} className="code-block--in-text" source={segment.code} language="javascript" />
        }
        return <code key={index} className="inline-code">{segment.code}</code>
      })}
    </>
  )
}

/** True when text holds code that RichText shows as a block (or, in `reference` mode, as a pointer). */
export function containsCodeBlock(text: string): boolean {
  return splitProse(text).some((segment) => segment.kind === 'fence' || (segment.kind === 'inline' && isEmbeddedProgram(segment.code)))
}
