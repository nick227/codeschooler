import { splitProse } from '@code-trainer/language-javascript/src/inlineCode'
import { containsCodeBlock, RichText } from './RichText'

export interface ProblemExample {
  label?: string
  input?: string
  output: string
  explanation?: string
}

export interface ProblemStatementProps {
  instruction: string
  examples?: ReadonlyArray<ProblemExample>
  className?: string
}

type InstructionBlock =
  | { kind: 'paragraph'; text: string }
  | { kind: 'subheading'; text: string }
  | { kind: 'list'; ordered: boolean; items: string[] }
  | { kind: 'code'; text: string }

const UNORDERED_ITEM = /^[-*]\s+(.*)$/
const ORDERED_ITEM = /^\d+\.\s+(.*)$/
const SUBHEADING_MAX_LENGTH = 60

function isFenceStart(line: string): boolean {
  return line.trimStart().startsWith('```')
}

function isSingleLineFence(line: string): boolean {
  const trimmed = line.trim()
  return trimmed.startsWith('```') && trimmed.endsWith('```') && trimmed.length >= 6 && !trimmed.slice(3, -3).includes('\n')
}

function parseListBlock(lines: string[], ordered: boolean): string[] | undefined {
  const matcher = ordered ? ORDERED_ITEM : UNORDERED_ITEM
  const items: string[] = []
  for (const raw of lines) {
    const trimmed = raw.trim()
    const match = matcher.exec(trimmed)
    if (match) {
      items.push(match[1]!.trim())
      continue
    }
    if (items.length === 0) return undefined
    if (/^\s{2,}\S/.test(raw)) {
      items[items.length - 1] = `${items[items.length - 1]} ${trimmed}`
      continue
    }
    return undefined
  }
  return items.length > 0 ? items : undefined
}

function isSubheading(lines: string[], nextChunkLines?: string[]): boolean {
  if (lines.length !== 1) return false
  const line = lines[0]!.trim()
  if (!line.endsWith(':') || line.length > SUBHEADING_MAX_LENGTH || line.includes('```')) return false
  if (nextChunkLines && nextChunkLines.length > 0) return true
  return line.split(/\s+/).length <= 5
}

function splitParagraphBlocks(lines: string[]): InstructionBlock[] {
  const blocks: InstructionBlock[] = []
  let i = 0

  while (i < lines.length) {
    const trimmed = lines[i]!.trim()
    if (!trimmed) {
      i++
      continue
    }

    const unorderedMatch = UNORDERED_ITEM.exec(trimmed)
    if (unorderedMatch) {
      const items: string[] = [unorderedMatch[1]!.trim()]
      i++
      while (i < lines.length) {
        const nextRaw = lines[i]!
        const nextTrimmed = nextRaw.trim()
        const nextMatch = UNORDERED_ITEM.exec(nextTrimmed)
        if (nextMatch) {
          items.push(nextMatch[1]!.trim())
          i++
        } else if (/^\s{2,}\S/.test(nextRaw)) {
          items[items.length - 1] = `${items[items.length - 1]} ${nextTrimmed}`
          i++
        } else {
          break
        }
      }
      blocks.push({ kind: 'list', ordered: false, items })
      continue
    }

    const orderedMatch = ORDERED_ITEM.exec(trimmed)
    if (orderedMatch) {
      const items: string[] = [orderedMatch[1]!.trim()]
      i++
      while (i < lines.length) {
        const nextRaw = lines[i]!
        const nextTrimmed = nextRaw.trim()
        const nextMatch = ORDERED_ITEM.exec(nextTrimmed)
        if (nextMatch) {
          items.push(nextMatch[1]!.trim())
          i++
        } else if (/^\s{2,}\S/.test(nextRaw)) {
          items[items.length - 1] = `${items[items.length - 1]} ${nextTrimmed}`
          i++
        } else {
          break
        }
      }
      blocks.push({ kind: 'list', ordered: true, items })
      continue
    }

    const remaining = lines.slice(i + 1)
    if (isSubheading([lines[i]!], remaining.length > 0 ? remaining : undefined)) {
      blocks.push({ kind: 'subheading', text: trimmed })
      i++
      continue
    }

    const proseLines: string[] = []
    while (i < lines.length) {
      const current = lines[i]!.trim()
      if (!current || UNORDERED_ITEM.test(current) || ORDERED_ITEM.test(current)) break
      proseLines.push(current)
      i++
    }
    if (proseLines.length > 0) {
      blocks.push({ kind: 'paragraph', text: proseLines.join(' ') })
    }
  }

  return blocks
}

/** Parse authored challenge instructions into clean paragraphs, lists, subheadings, and fenced code blocks. */
export function parseInstructionBlocks(instruction: string): InstructionBlock[] {
  const normalized = instruction.replace(/\r\n?/g, '\n').trim()
  if (!normalized) return []

  const rawLines = normalized.split('\n')
  const chunks: Array<{ kind: 'code'; text: string } | { kind: 'prose'; lines: string[] }> = []
  let proseBuffer: string[] = []
  let codeBuffer: string[] = []
  let inFence = false

  const flushProse = () => {
    if (proseBuffer.length === 0) return
    chunks.push({ kind: 'prose', lines: proseBuffer })
    proseBuffer = []
  }

  for (const line of rawLines) {
    if (inFence) {
      codeBuffer.push(line)
      if (isFenceStart(line)) {
        chunks.push({ kind: 'code', text: codeBuffer.join('\n') })
        codeBuffer = []
        inFence = false
      }
      continue
    }

    if (isSingleLineFence(line)) {
      flushProse()
      chunks.push({ kind: 'code', text: line.trim() })
      continue
    }

    if (isFenceStart(line)) {
      flushProse()
      inFence = true
      codeBuffer = [line]
      continue
    }

    if (line.trim() === '') {
      flushProse()
      continue
    }

    proseBuffer.push(line)
  }

  if (inFence && codeBuffer.length > 0) {
    chunks.push({ kind: 'code', text: codeBuffer.join('\n') })
  }
  flushProse()

  const blocks: InstructionBlock[] = []
  for (let i = 0; i < chunks.length; i++) {
    const chunk = chunks[i]!
    if (chunk.kind === 'code') {
      blocks.push({ kind: 'code', text: chunk.text })
      continue
    }
    const unordered = parseListBlock(chunk.lines, false)
    if (unordered) {
      blocks.push({ kind: 'list', ordered: false, items: unordered })
      continue
    }
    const ordered = parseListBlock(chunk.lines, true)
    if (ordered) {
      blocks.push({ kind: 'list', ordered: true, items: ordered })
      continue
    }
    const nextChunk = chunks[i + 1]
    if (isSubheading(chunk.lines, nextChunk?.kind === 'prose' ? nextChunk.lines : undefined)) {
      blocks.push({ kind: 'subheading', text: chunk.lines[0]!.trim() })
      continue
    }
    blocks.push(...splitParagraphBlocks(chunk.lines))
  }

  return blocks
}

function renderBoldAndRichText(text: string, mode: 'block' | 'inline') {
  const segments = splitProse(text)
  return segments.map((segment, index) => {
    if (segment.kind !== 'text') {
      const raw = segment.kind === 'inline'
        ? (segment.code.includes('`') ? `\`\` ${segment.code} \`\`` : `\`${segment.code}\``)
        : `\`\`\`${segment.language ?? ''}${segment.label ? ` ${segment.label}` : ''}\n${segment.code}\n\`\`\``
      return <RichText key={index} text={raw} code={mode} />
    }
    const parts = segment.text.split(/(\*\*[^*]+\*\*)/g)
    return parts.map((part, partIndex) => {
      if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
        return <strong key={`${index}-${partIndex}`}>{part.slice(2, -2)}</strong>
      }
      return <RichText key={`${index}-${partIndex}`} text={part} code={mode} />
    })
  })
}

function ExampleValue({ value }: { value: string }) {
  if (value.includes('\n')) {
    return <pre className="problem-example__pre"><code>{value}</code></pre>
  }
  return <code className="problem-example__code">{value}</code>
}

export function ProblemStatement({ instruction, examples, className }: ProblemStatementProps) {
  const blocks = parseInstructionBlocks(instruction)
  const rootClass = className ? `problem-statement ${className}` : 'problem-statement'

  return (
    <div className={rootClass}>
      {blocks.length > 0 && (
        <div className="problem-statement__body">
          {blocks.map((block, index) => {
            if (block.kind === 'code') {
              return <div key={index} className="problem-statement__block"><RichText text={block.text} /></div>
            }
            if (block.kind === 'subheading') {
              return <p key={index} className="problem-subheading">{renderBoldAndRichText(block.text, 'inline')}</p>
            }
            if (block.kind === 'list') {
              const ListTag = block.ordered ? 'ol' : 'ul'
              return (
                <ListTag key={index} className={`problem-list ${block.ordered ? 'is-ordered' : 'is-unordered'}`}>
                  {block.items.map((item, itemIndex) => (
                    <li key={itemIndex}>{renderBoldAndRichText(item, 'inline')}</li>
                  ))}
                </ListTag>
              )
            }
            if (containsCodeBlock(block.text)) {
              return <div key={index} className="problem-paragraph">{renderBoldAndRichText(block.text, 'block')}</div>
            }
            return <p key={index} className="problem-paragraph">{renderBoldAndRichText(block.text, 'inline')}</p>
          })}
        </div>
      )}

      {examples && examples.length > 0 && (
        <section className="problem-examples" aria-label="Examples">
          {examples.map((example, index) => {
            const heading = example.label ?? (examples.length === 1 ? 'Example' : `Example ${index + 1}`)
            return (
              <div key={index} className="problem-example">
                <p className="problem-example__title">{heading}</p>
                <dl className="problem-example__rows">
                  {example.input !== undefined && (
                    <div className="problem-example__row">
                      <dt>Input</dt>
                      <dd><ExampleValue value={example.input} /></dd>
                    </div>
                  )}
                  <div className="problem-example__row">
                    <dt>{example.input !== undefined ? 'Output' : 'Expected'}</dt>
                    <dd><ExampleValue value={example.output} /></dd>
                  </div>
                  {example.explanation !== undefined && (
                    <div className="problem-example__row">
                      <dt>Explanation</dt>
                      <dd className="problem-example__explanation">
                        {renderBoldAndRichText(example.explanation, 'inline')}
                      </dd>
                    </div>
                  )}
                </dl>
              </div>
            )
          })}
        </section>
      )}
    </div>
  )
}
