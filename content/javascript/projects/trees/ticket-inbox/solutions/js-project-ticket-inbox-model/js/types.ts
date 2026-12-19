// The shapes the inbox works with.

export type Priority = 'low' | 'normal' | 'high' | 'urgent'

interface TicketBase {
  id: string
  subject: string
  customer: string
  priority: Priority
  createdAt: string
}

export interface OpenTicket extends TicketBase {
  status: 'open'
}

export interface AssignedTicket extends TicketBase {
  status: 'assigned'
  assignee: string
}

export interface ResolvedTicket extends TicketBase {
  status: 'resolved'
  assignee: string
  resolution: string
}

/** Each status has exactly the fields it needs, and status tells them apart. */
export type Ticket = OpenTicket | AssignedTicket | ResolvedTicket

export type TicketStatus = Ticket['status']

/** What a request returns: a value, or a message to show instead of throwing. */
export type Result<T> = { ok: true; value: T } | { ok: false; error: string }
