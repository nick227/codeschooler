// Rendering helpers: they turn state into page elements and hold no state.
// This file is provided.
import { availableAction, describeStatus } from './actions.js'
import { statusCounts, visibleTickets, type InboxState } from './inbox.js'
import type { Ticket } from './types.js'

const PRIORITY_LABEL = { low: 'Low', normal: 'Normal', high: 'High', urgent: 'Urgent' } as const

function element<T extends Element>(root: ParentNode, selector: string): T {
  const found = root.querySelector<T>(selector)
  if (!found) throw new Error(`index.html needs ${selector}`)
  return found
}

function formatCreated(iso: string): string {
  return iso.slice(0, 16).replace('T', ' ')
}

export function renderInbox(root: HTMLElement, state: InboxState): void {
  const counts = statusCounts(state.tickets)
  element(root, '#counts').textContent = `Open ${counts.open ?? 0} · Assigned ${counts.assigned ?? 0} · Resolved ${counts.resolved ?? 0}`

  const notice = element(root, '#notice')
  notice.className = state.error ? 'notice is-error' : 'notice'
  if (state.loading) notice.textContent = 'Loading tickets…'
  else if (state.error) notice.textContent = state.error
  else if (state.skipped > 0) notice.textContent = `${state.skipped} record${state.skipped === 1 ? '' : 's'} could not be read and ${state.skipped === 1 ? 'is' : 'are'} not shown.`
  else notice.textContent = ''

  const shown = visibleTickets(state.tickets, state.filter)
  element(root, '#ticket-list').replaceChildren(...shown.map((ticket) => ticketRow(ticket, ticket.id === state.selectedId)))
  if (!state.loading && shown.length === 0) element(root, '#ticket-list').replaceChildren(emptyRow())

  renderDetail(element(root, '#detail'), state.tickets.find((ticket) => ticket.id === state.selectedId) ?? null)
}

function ticketRow(ticket: Ticket, selected: boolean): HTMLLIElement {
  const item = document.createElement('li')
  const button = document.createElement('button')
  button.type = 'button'
  button.className = selected ? 'ticket is-selected' : 'ticket'
  button.dataset.id = ticket.id
  button.setAttribute('aria-pressed', String(selected))
  const title = document.createElement('span')
  title.className = 'ticket__title'
  title.textContent = `${ticket.id} · ${ticket.subject}`
  const meta = document.createElement('span')
  meta.className = 'ticket__meta'
  const priority = document.createElement('span')
  priority.className = `priority-${ticket.priority}`
  priority.textContent = PRIORITY_LABEL[ticket.priority]
  meta.append(priority, ` · ${ticket.customer} · ${describeStatus(ticket)}`)
  button.append(title, meta)
  item.append(button)
  return item
}

function emptyRow(): HTMLLIElement {
  const item = document.createElement('li')
  item.className = 'ticket-list__empty'
  item.textContent = 'No tickets match.'
  return item
}

function renderDetail(panel: HTMLElement, ticket: Ticket | null): void {
  panel.hidden = ticket === null
  if (!ticket) return
  element(panel, '#detail-title').textContent = `${ticket.id} · ${ticket.subject}`
  element(panel, '#detail-meta').textContent = `${ticket.customer} · ${PRIORITY_LABEL[ticket.priority]} priority · opened ${formatCreated(ticket.createdAt)}`
  element(panel, '#detail-status').textContent = describeStatus(ticket)
  const actions = element<HTMLElement>(panel, '#detail-actions')
  actions.dataset.ticket = ticket.id
  const action = availableAction(ticket)
  if (action === 'assign') {
    const button = document.createElement('button')
    button.type = 'button'
    button.dataset.action = 'assign'
    button.textContent = 'Assign to me'
    actions.replaceChildren(button)
  } else if (action === 'resolve') {
    const label = document.createElement('label')
    label.htmlFor = 'resolution'
    label.textContent = 'How was it resolved?'
    const note = document.createElement('textarea')
    note.id = 'resolution'
    note.rows = 3
    const button = document.createElement('button')
    button.type = 'button'
    button.dataset.action = 'resolve'
    button.textContent = 'Resolve ticket'
    actions.replaceChildren(label, note, button)
  } else {
    actions.replaceChildren()
  }
}
