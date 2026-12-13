/** Splits text into sentence-sized chunks so long lines stay cancellable (research/browser-speech.md). */
export function speechChunks(text: string, max = 220): string[] {
  const plain = text
    .replace(/```[\s\S]*?```/g, ' (see the code on screen) ')
    .replace(/`([^`]{1,40})`/g, '$1')
    .replace(/`[^`]*`/g, ' (see the code on screen) ')
    .replace(/\s+/g, ' ')
    .trim()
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
