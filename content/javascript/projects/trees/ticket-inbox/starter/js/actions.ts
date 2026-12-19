import type { Ticket } from './types.js'

export type TicketAction = 'assign' | 'resolve'

/** The status line for a ticket, for example "Assigned to Sam Ortiz". */
export function describeStatus(ticket: Ticket): string {
  // TODO (milestone 4): describe each status with the fields it has.
  return ticket.status
}

/** What an agent can do next: assign an open ticket, resolve an assigned one. */
export function availableAction(ticket: Ticket): TicketAction | null {
  // TODO (milestone 4)
  void ticket
  return null
}
