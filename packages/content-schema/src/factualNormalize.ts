import type { FactualMatch } from './interview'

// Conservative normalization for short factual answers (docs/27 §3.2). It
// lives with the schema so the content gate and Judgment share one definition;
// @code-trainer/evaluators owns matching.

const QUOTE_PAIRS: Array<[string, string]> = [['"', '"'], ["'", "'"], ['`', '`'], ['“', '”'], ['‘', '’']]
const ARTICLE = /^(?:a|an|the)\s+/i
export const FACTUAL_NUMBER = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i

export const DEFAULT_FACTUAL_MATCH: FactualMatch = { case: 'insensitive', articles: false, wrappers: [], numeric: false }

function stripQuotes(text: string): string {
  for (const [open, close] of QUOTE_PAIRS) {
    if (text.length >= 2 && text.startsWith(open) && text.endsWith(close)) return text.slice(open.length, -close.length).trim()
  }
  return text
}

/** A single final full stop after a word, bracket or closing quote; never "..." or "a.b" inside code. */
function stripTerminalStop(text: string): string {
  return /[\w)\]"'`\u201d\u2019]\.$/.test(text) && !text.endsWith('..') ? text.slice(0, -1).trimEnd() : text
}

function stripWrapper(text: string, wrappers: readonly string[]): string {
  const lower = text.toLowerCase()
  for (const wrapper of [...wrappers].sort((a, b) => b.length - a.length)) {
    if (lower.startsWith(`${wrapper} `)) return text.slice(wrapper.length + 1).trim()
  }
  return text
}

/** The comparable form of an answer under an item's match rules. */
export function normalizeFactual(raw: string, match: Partial<FactualMatch> = {}): string {
  const rules = { ...DEFAULT_FACTUAL_MATCH, ...match }
  let text = raw.normalize('NFKC').replace(/\s+/g, ' ').trim()
  for (let pass = 0; pass < 4; pass += 1) {
    const before = text
    text = stripTerminalStop(text)
    text = stripWrapper(text, rules.wrappers)
    text = stripQuotes(text)
    if (rules.articles) text = text.replace(ARTICLE, '')
    text = text.trim()
    if (text === before) break
  }
  return rules.case === 'insensitive' ? text.toLowerCase() : text
}
