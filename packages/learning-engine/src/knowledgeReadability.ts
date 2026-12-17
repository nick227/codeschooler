import type { KnowledgeLesson } from '@code-trainer/content-schema'
import type { GateFinding } from './gateFindings'

/** Editorial signals only. They cannot establish technical accuracy or comprehension.
 * Keep thresholds generous and findings actionable; never enforce a prose quota.
 */
export const READABILITY_GUIDANCE = {
  longSentenceWords: 35,
  denseParagraphWords: 130,
  longExampleLines: 40,
  longLessonWords: { beginner: 500, intermediate: 700, advanced: 1000 },
} as const

// Mask code before measuring prose so identifiers, decimal points and snippets
// do not masquerade as difficult sentences. Preserve paragraph boundaries.
function proseOnly(text: string): string {
  return text.replace(/```[\s\S]*?```/g, ' ').replace(/`[^`\n]*`/g, ' code ')
}
function wordCount(text: string): number {
  return (text.match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu) ?? []).length
}
function paragraphs(text: string): string[] {
  return proseOnly(text).split(/\n\s*\n/).map((part) => part.trim()).filter(Boolean)
}
const fillerPattern = /\b(?:obviously|needless to say|as you might expect|the trick is|it goes without saying|simply put)\b/gi

export function runKnowledgeReadabilityGate(lessons: readonly KnowledgeLesson[]): GateFinding[] {
  const findings: GateFinding[] = []
  for (const lesson of lessons) {
    const blocks = lesson.sections.flatMap((section) => section.blocks)
    const prose = blocks.flatMap((block) => {
      if (block.kind === 'prose' || block.kind === 'callout') return paragraphs(block.text)
      if (block.kind === 'example') return paragraphs(block.walkthrough)
      if (block.kind === 'terms') return block.items.flatMap((item) => paragraphs(item.definition))
      return []
    })
    const add = (requirement: string, action: string, detail: string) => findings.push({
      concern: 'pedagogical', severity: 'warning', file: `content/knowledge/lessons/${lesson.id}.yaml`,
      itemId: lesson.id, requirement, action, detail,
    })
    const sentences = prose.flatMap((part) => part.split(/(?<=[.!?])\s+/))
    const longestSentenceText = sentences.reduce((longest, part) => wordCount(part) > wordCount(longest) ? part : longest, '')
    const longestSentence = wordCount(longestSentenceText)
    if (longestSentence > READABILITY_GUIDANCE.longSentenceWords) add(
      'Readability: long sentence', 'Review the sentence; separate independent ideas if that improves clarity',
      `${longestSentence} words: ${longestSentenceText.slice(0, 100)}${longestSentenceText.length > 100 ? '…' : ''}`)
    const longestParagraphText = prose.reduce((longest, part) => wordCount(part) > wordCount(longest) ? part : longest, '')
    const longestParagraph = wordCount(longestParagraphText)
    if (longestParagraph > READABILITY_GUIDANCE.denseParagraphWords) add(
      'Readability: dense paragraph', 'Give each paragraph one main idea; do not remove necessary explanation',
      `${longestParagraph} words: ${longestParagraphText.slice(0, 100)}${longestParagraphText.length > 100 ? '…' : ''}`)
    const fillers = [...new Set(prose.flatMap((part) => [...part.matchAll(fillerPattern)].map((match) => match[0].toLowerCase())))]
    if (fillers.length) add(
      'Readability: possible filler phrasing', 'Replace filler with a direct explanation where appropriate', fillers.join(', '))
    const total = prose.reduce((sum, part) => sum + wordCount(part), 0)
    if (total > READABILITY_GUIDANCE.longLessonWords[lesson.difficulty]) add(
      'Readability: review lesson focus', 'Keep the explanation if useful; split only when teaching a separate concept',
      `${total} prose words (${lesson.difficulty})`)
    const longestExample = Math.max(0, ...blocks.flatMap((block) => block.kind === 'example' ? [block.code.source.split('\n').length] : []))
    if (longestExample > READABILITY_GUIDANCE.longExampleLines) add(
      'Readability: long worked example', 'Consider progressive examples or an execution trace; preserve necessary code',
      `${longestExample} lines in the longest example`)
  }
  return findings
}
