import type { KeyboardEvent } from 'react'

export const WORKSPACE_GUIDE_TABS = [
  { id: 'problem', label: 'Problem' },
  { id: 'hints', label: 'Hints' },
  { id: 'solution', label: 'Solution' },
  { id: 'community', label: 'Community' },
] as const

export type WorkspaceGuideTab = (typeof WORKSPACE_GUIDE_TABS)[number]['id']

export function workspaceTabKeys(event: KeyboardEvent<HTMLElement>) {
  if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
  const tabs = Array.from(event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="tab"]') ?? [])
    .filter((tab) => !tab.hidden && getComputedStyle(tab).display !== 'none')
  const index = tabs.indexOf(event.currentTarget as HTMLButtonElement)
  const next = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1
    : (index + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length
  event.preventDefault()
  tabs[next]?.focus()
  tabs[next]?.click()
}

export function WorkspaceTabs<T extends string>({ id, label, tabs, selected, onSelect }: {
  id: string
  label: string
  tabs: readonly { id: T; label: string; className?: string }[]
  selected: T
  onSelect: (tab: T) => void
}) {
  return (
    <div className="workspace-tabs" role="tablist" aria-label={label}>
      {tabs.map((tab) => (
        <button
          key={tab.id}
          id={`${id}-tab-${tab.id}`}
          type="button"
          role="tab"
          aria-controls={`${id}-panel-${tab.id}`}
          aria-selected={selected === tab.id}
          tabIndex={selected === tab.id ? 0 : -1}
          className={tab.className}
          onKeyDown={workspaceTabKeys}
          onClick={() => onSelect(tab.id)}
        >
          {tab.label}
        </button>
      ))}
    </div>
  )
}
