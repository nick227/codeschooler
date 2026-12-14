import { isEmbeddedProgram, splitProse } from '@code-trainer/language-javascript/src/inlineCode'

export const CODE_ON_SCREEN = '(see the code on screen)'
/** Inline code up to this length is a term worth saying (`map`, `null`, `items.length`). */
const SPOKEN_TERM_MAX = 40

/**
 * What the voice says for a line: short inline terms are read, programs and
 * code blocks are replaced by a pointer to the screen. Same program rule as
 * the content gate (language-javascript/inlineCode).
 */
export function speakableText(text: string): string {
  // A reply cut off mid-block leaves an unclosed fence; never read what follows it.
  const closed = (text.match(/```/g)?.length ?? 0) % 2 === 1 ? `${text.slice(0, text.lastIndexOf('```'))} ${CODE_ON_SCREEN}` : text
  return splitProse(closed).map((segment) => {
    if (segment.kind === 'text') return segment.text
    if (segment.kind === 'fence') return ` ${CODE_ON_SCREEN} `
    return segment.code.length <= SPOKEN_TERM_MAX && !isEmbeddedProgram(segment.code) ? segment.code : ` ${CODE_ON_SCREEN} `
  }).join('').replace(/\s+/g, ' ').trim()
}

/** Splits text into sentence-sized chunks so long lines stay cancellable (research/browser-speech.md). */
export function speechChunks(text: string, max = 220): string[] {
  const plain = speakableText(text)
  if (!plain) return []
  const sentences = plain.match(/[^.!?]+[.!?]+["')\]]*\s*|[^.!?]+$/g) ?? [plain]
  const chunks: string[] = []
  for (const sentence of sentences.map((entry) => entry.trim()).filter(Boolean)) {
    if (sentence.length <= max) { chunks.push(sentence); continue }
    let rest = sentence
    while (rest.length > max) {
      const cut = Math.max(rest.lastIndexOf(', ', max), rest.lastIndexOf(' ', max))
      const at = cut > max / 2 ? cut + 1 : max
      chunks.push(rest.slice(0, at).trim())
      rest = rest.slice(at).trim()
    }
    if (rest) chunks.push(rest)
  }
  return chunks
}
