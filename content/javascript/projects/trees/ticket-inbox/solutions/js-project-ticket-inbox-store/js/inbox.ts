import type { Priority, Ticket, TicketStatus } from './types.js'

export type StatusFilter = TicketStatus | 'all'

export interface InboxFilter {
  status: StatusFilter
  query: string
}

export interface InboxState {
  tickets: Ticket[]
  skipped: number
  filter: InboxFilter
  selectedId: string | null
  loading: boolean
  error: string
}

export const INITIAL_STATE: InboxState = {
  tickets: [],
  skipped: 0,
  filter: { status: 'all', query: '' },
  selectedId: null,
  loading: true,
  error: '',
}

const PRIORITY_ORDER: Record<Priority, number> = { urgent: 0, high: 1, normal: 2, low: 3 }

/** Counts items by the key keyOf returns. Keys with no items are absent. */
export function countBy<T, K extends string>(items: readonly T[], keyOf: (item: T) => K): Partial<Record<K, number>> {
  const counts: Partial<Record<K, number>> = {}
  for (const item of items) {
    const key = keyOf(item)
    counts[key] = (counts[key] ?? 0) + 1
  }
  return counts
}

/** Tickets that match the filter, most urgent first, then oldest first. */
export function visibleTickets(tickets: readonly Ticket[], filter: InboxFilter): Ticket[] {
  const query = filter.query.trim().toLowerCase()
  return tickets
    .filter((ticket) => filter.status === 'all' || ticket.status === filter.status)
    .filter((ticket) => !query || [ticket.id, ticket.subject, ticket.customer].some((text) => text.toLowerCase().includes(query)))
    .sort((a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority] || a.createdAt.localeCompare(b.createdAt))
}

/** How many tickets have each status, including statuses with none. */
export function statusCounts(tickets: readonly Ticket[]): Record<TicketStatus, number> {
  return { open: 0, assigned: 0, resolved: 0, ...countBy(tickets, (ticket) => ticket.status) }
}
