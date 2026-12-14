export const MAX_GUIDED_HINT_LEVEL = 3
export const SOLUTION_HINT_LEVEL = 4

export type HintSegment = { kind: 'prose'; text: string } | { kind: 'code'; code: string; language?: string }

const BARE_CODE_START = /^(?:function\b|const\b|let\b|var\b|return\b|if\s*\(|for\s*\(|while\s*\(|try\s*\{|class\b|async\s+function\b|console\.\w+\s*\(|\/\/)/

export function stageLabel(level: number): string {
  if (level === 1) return 'Hint 1 · Understand'
  if (level === 2) return 'Hint 2 · Approach'
  if (level === 3) return 'Hint 3 · Implement'
  if (level === SOLUTION_HINT_LEVEL) return 'Worked solution'
  return `Hint ${level}`
}

export function stripRedundantPrefix(level: number, message: string): string {
  const trimmed = message.trim()
  if (level === 1) return trimmed.replace(/^Understand:\s*/i, '')
  if (level === 2) return trimmed.replace(/^Approach:\s*/i, '')
  if (level === 3) return trimmed.replace(/^Implement:\s*/i, '')
  if (level === SOLUTION_HINT_LEVEL) {
    return trimmed.replace(/^(?:Worked solution|Solution)(?:\s*:\s*|\s*[—–-]\s+|\s*\r?\n+)/i, '')
  }
  return trimmed
}

export function looksLikeCodeBlock(block: string): boolean {
  return BARE_CODE_START.test(block.trim())
}

export function normalizeProseParagraph(paragraph: string): string {
  if (!paragraph.includes('\n')) return paragraph
  const lines = paragraph.split(/\r?\n/)
  if (lines.some((line) => /^\s*(?:\d+\.|[-*•])\s+/.test(line))) {
    return paragraph
  }
  return lines
    .map((line) => line.trim())
    .filter(Boolean)
    .join(' ')
}

function pushProseParagraphs(
  segments: HintSegment[],
  text: string,
  options: { normalizeProse: boolean; detectBareCode: boolean },
): void {
  const trimmed = text.trim()
  if (!trimmed) return
  for (const para of trimmed.split(/\r?\n\r?\n+/)) {
    const clean = para.trim()
    if (!clean) continue
    if (options.detectBareCode && looksLikeCodeBlock(clean)) {
      segments.push({ kind: 'code', code: clean })
    } else {
      segments.push({
        kind: 'prose',
        text: options.normalizeProse ? normalizeProseParagraph(clean) : clean,
      })
    }
  }
}

/**
 * Splits prose and fenced Markdown code blocks in linear O(N) time without
 * backtracking regular expressions.
 */
export function parseFencedBlocks(
  rawText: string,
  options: { normalizeProse?: boolean; detectBareCodeOnUnfenced?: boolean } = {},
): HintSegment[] {
  const normalizeProse = options.normalizeProse ?? false
  const detectBareCodeOnUnfenced = options.detectBareCodeOnUnfenced ?? false
  const lines = rawText.split(/\r?\n/)
  const segments: HintSegment[] = []
  let proseLines: string[] = []
  let codeLines: string[] = []
  let inFence = false
  let hasFence = false
  let fenceLanguage: string | undefined

  const flushProse = (detectBareCode: boolean) => {
    if (proseLines.length === 0) return
    pushProseParagraphs(segments, proseLines.join('\n'), {
      normalizeProse,
      detectBareCode,
    })
    proseLines = []
  }

  for (const line of lines) {
    if (line.trimStart().startsWith('```')) {
      if (inFence) {
        const code = codeLines.join('\n').trimEnd()
        if (code) segments.push({ kind: 'code', code, ...(fenceLanguage ? { language: fenceLanguage } : {}) })
        codeLines = []
        inFence = false
      } else {
        hasFence = true
        flushProse(false)
        inFence = true
        fenceLanguage = /^```([\w+-]+)/.exec(line.trimStart())?.[1]
        codeLines = []
      }
    } else if (inFence) {
      codeLines.push(line)
    } else {
      proseLines.push(line)
    }
  }

  if (inFence) {
    // Unclosed fence: flush safely as prose without dropping text or backtracking.
    proseLines.push('```', ...codeLines)
  }

  flushProse(!hasFence && detectBareCodeOnUnfenced)
  return segments
}

export function parseHintSegments(level: number, rawMessage: string): HintSegment[] {
  const body = stripRedundantPrefix(level, rawMessage)
  return parseFencedBlocks(body, {
    normalizeProse: true,
    detectBareCodeOnUnfenced: level === SOLUTION_HINT_LEVEL,
  })
}
