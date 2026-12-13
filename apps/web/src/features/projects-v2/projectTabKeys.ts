import type { KeyboardEvent } from 'react'

/** Roving keyboard focus for Projects-only tablists. Activation uses the same click path. */
export function projectTabKeys(event: KeyboardEvent<HTMLElement>) {
  if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
  const list = event.currentTarget.closest('[role="tablist"]')
  const tabs = Array.from(list?.querySelectorAll<HTMLButtonElement>('[role="tab"]') ?? []).filter((tab) => tab.getClientRects().length && getComputedStyle(tab).visibility !== 'hidden')
  const index = tabs.indexOf(event.currentTarget as HTMLButtonElement)
  const next = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1
    : (index + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length
  event.preventDefault()
  tabs[next]?.focus()
  tabs[next]?.click()
}
