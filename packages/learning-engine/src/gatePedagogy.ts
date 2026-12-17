import type { ContentCatalog } from './validate'
import type { GateFinding } from './gateFindings'
import { findingsForCatalog, toGateFindings } from './pedagogicalFindings'
import { runInlineCodeGate } from './inlineCodeFindings'
import { runKnowledgeQuestionGate } from './knowledgeFindings'
import { runKnowledgeReadabilityGate } from './knowledgeReadability'

/** Publishing-gate pedagogical concern — shared findings, gate severity. */
export function runPedagogicalGate(catalog: ContentCatalog): GateFinding[] {
  return [...toGateFindings(findingsForCatalog(catalog)), ...runInlineCodeGate(catalog), ...runKnowledgeQuestionGate(catalog.quizSets), ...runKnowledgeReadabilityGate(catalog.knowledgeLessons ?? [])]
}
