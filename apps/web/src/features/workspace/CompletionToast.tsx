import { useEffect, useState } from 'react'
import type { WorkspaceViewState } from './workspace.types'

export function CompletionToast({ completion }: { completion?: WorkspaceViewState['completion'] }) {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    setVisible(Boolean(completion))
    if (!completion) return
    const timer = window.setTimeout(() => setVisible(false), 4000)
    return () => window.clearTimeout(timer)
  }, [completion])

  return (
    <div className="completion-toast" role="status" aria-live="polite" aria-atomic="true">
      {visible && completion && (
        <span>✓ Challenge complete · {completion.xpAwarded > 0
          ? `+${completion.xpAwarded} XP earned`
          : completion.newlyCompleted ? 'Completed' : 'Already completed'}</span>
      )}
    </div>
  )
}
