import type { Ticket } from './types.js'

/**
 * Returns a ticket built from data the program did not create, such as a
 * server response, or null when the data does not describe a valid ticket.
 */
export function parseTicket(value: unknown): Ticket | null {
  // TODO (milestone 1): check every field instead of trusting the data.
  return value as Ticket
}
