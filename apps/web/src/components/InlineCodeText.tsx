import { Fragment, memo, type ReactNode } from 'react'

const INLINE_CODE_SPLIT = /(``(?:[^`]|`(?!`))+``|`[^`]+`)/g

function unwrapCodeSpan(part: string): string | null {
  if (part.startsWith('``') && part.endsWith('``') && part.length >= 5) {
    const inner = part.slice(2, -2)
    if (inner.length >= 2 && inner.startsWith(' ') && inner.endsWith(' ') && inner.trim().length > 0) {
      return inner.slice(1, -1)
    }
    return inner
  }
  if (part.startsWith('`') && part.endsWith('`') && part.length >= 3) {
    return part.slice(1, -1)
  }
  return null
}

/**
 * Renders inline backtick spans (including CommonMark double-backtick spans)
 * inside prose without risking HTML injection.
 */
export const InlineCodeText = memo(function InlineCodeText({
  text,
  codeClassName = 'inline-code',
  renderCode,
}: {
  text: string
  codeClassName?: string
  renderCode?: (code: string, index: number) => ReactNode
}) {
  return (
    <>
      {text.split(INLINE_CODE_SPLIT).map((part, index) => {
        const code = unwrapCodeSpan(part)
        if (code === null) {
          return <Fragment key={index}>{part}</Fragment>
        }
        if (renderCode) {
          return <Fragment key={index}>{renderCode(code, index)}</Fragment>
        }
        return (
          <code key={index} className={codeClassName}>
            {code}
          </code>
        )
      })}
    </>
  )
})
