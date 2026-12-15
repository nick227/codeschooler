/** Split prose without breaking inline code or changing its displayed text.
 * Sentence positions are independent of the voice/provider and survive
 * switching from native synthesis to pre-generated, aligned audio. */
export function narrationSentences(text: string): string[] {
  if (!text.trim()) return []
  const masked = text.replace(/\x60{3}[\s\S]*?\x60{3}|\x60{2}[^\n]*?\x60{2}|\x60[^\x60\n]+\x60/g,
    (match) => 'x'.repeat(match.length))
  if (typeof Intl.Segmenter === 'function') {
    return Array.from(new Intl.Segmenter('en', { granularity: 'sentence' }).segment(masked),
      (part) => text.slice(part.index, part.index + part.segment.length))
  }
  const result: string[] = []
  let start = 0
  for (const match of masked.matchAll(/[.!?]+["')\]]*(?:\s+|$)/g)) {
    const end = match.index + match[0].length
    result.push(text.slice(start, end))
    start = end
  }
  if (start < text.length) result.push(text.slice(start))
  return result
}
