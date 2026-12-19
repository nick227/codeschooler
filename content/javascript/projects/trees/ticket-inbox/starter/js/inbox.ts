import type { Ticket, TicketStatus } from './types.js'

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

// TODO (milestone 3): type countBy generically, so keyOf receives the real
// item type and the result has one count per key.
export function countBy(items: any[], keyOf: (item: any) => string): any {
  const counts: any = {}
  for (const item of items) counts[keyOf(item)] = (counts[keyOf(item)] ?? 0) + 1
  return counts
}

/** Tickets that match the filter, most urgent first, then oldest first. */
export function visibleTickets(tickets: readonly Ticket[], filter: InboxFilter): Ticket[] {
  // TODO (milestone 3): filter by status and query, then sort.
  void filter
  return [...tickets]
}

/** How many tickets have each status, including statuses with none. */
export function statusCounts(tickets: readonly Ticket[]): Record<string, number> {
  // TODO (milestone 3)
  void tickets
  return {}
}
