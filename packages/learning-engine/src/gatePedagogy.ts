import type { ContentCatalog } from './validate'
import type { GateFinding } from './gateFindings'
import { findingsForCatalog, toGateFindings } from './pedagogicalFindings'
import { runInlineCodeGate } from './inlineCodeFindings'

/** Publishing-gate pedagogical concern — shared findings, gate severity. */
export function runPedagogicalGate(catalog: ContentCatalog): GateFinding[] {
  return [...toGateFindings(findingsForCatalog(catalog)), ...runInlineCodeGate(catalog)]
}
