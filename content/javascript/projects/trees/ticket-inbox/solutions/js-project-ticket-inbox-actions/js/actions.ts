import type { Ticket } from './types.js'

export type TicketAction = 'assign' | 'resolve'

/** The status line for a ticket, for example "Assigned to Sam Ortiz". */
export function describeStatus(ticket: Ticket): string {
  switch (ticket.status) {
    case 'open':
      return 'Waiting for an agent'
    case 'assigned':
      return `Assigned to ${ticket.assignee}`
    case 'resolved':
      return `Resolved by ${ticket.assignee}: ${ticket.resolution}`
    default: {
      // Adding a status to Ticket makes this line a type error until it is handled.
      const unhandled: never = ticket
      return unhandled
    }
  }
}

/** What an agent can do next: assign an open ticket, resolve an assigned one. */
export function availableAction(ticket: Ticket): TicketAction | null {
  switch (ticket.status) {
    case 'open':
      return 'assign'
    case 'assigned':
      return 'resolve'
    case 'resolved':
      return null
  }
}
