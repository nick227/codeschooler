export type GateConcern = 'structural' | 'behavioral' | 'pedagogical' | 'coverage'

export interface GateFinding {
  concern: GateConcern
  severity: 'error' | 'warning' | 'finding'
  file?: string
  itemId?: string
  requirement: string
  action: string
  detail?: string
}

export interface GateReport {
  ok: boolean
  findings: GateFinding[]
}

export function formatFinding(finding: GateFinding): string {
  const where = [finding.file, finding.itemId].filter(Boolean).join(' / ')
  const head = where ? `[${finding.concern}] ${where}` : `[${finding.concern}]`
  return `${head}: ${finding.requirement} → ${finding.action}${finding.detail ? ` (${finding.detail})` : ''}`
}
