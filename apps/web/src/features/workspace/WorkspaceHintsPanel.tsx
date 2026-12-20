import type { ReactNode } from 'react'

export function WorkspaceHintsPanel({ reference, children }: { reference: ReactNode; children: ReactNode }) {
  return (
    <div className="workspace-hints-panel">
      <section className="workspace-hints-section" aria-label="Reference">
        <h2 className="workspace-hints-heading">Reference</h2>
        {reference}
      </section>
      <section className="workspace-hints-section" aria-label="Hints">
        <h2 className="workspace-hints-heading">Hints</h2>
        {children}
      </section>
    </div>
  )
}
