import type { ContentCatalog } from './validate'
import type { GateFinding } from './gateFindings'
import { findingsForCatalog, toGateFindings } from './pedagogicalFindings'

/**
 * @deprecated Prefer runPedagogicalGate / findingsForCatalog.
 * Kept as a thin alias for older callers and tests.
 */
export function runSharedQualityChecks(catalog: ContentCatalog): GateFinding[] {
  return toGateFindings(findingsForCatalog(catalog))
}
