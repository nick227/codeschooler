// The shapes the inbox works with.

export type Priority = 'low' | 'normal' | 'high' | 'urgent'

// TODO (milestone 1): one interface with optional fields allows tickets that
// cannot exist, such as an assigned ticket with no assignee or an open ticket
// with a resolution. Describe each status as its own shape instead.
export interface Ticket {
  id: string
  subject: string
  customer: string
  priority: Priority
  createdAt: string
  status: string
  assignee?: string
  resolution?: string
}

export type TicketStatus = Ticket['status']

/** What a request returns: a value, or a message to show instead of throwing. */
export type Result<T> = { ok: true; value: T } | { ok: false; error: string }
