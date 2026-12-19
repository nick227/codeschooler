import type { Priority, Ticket } from './types.js'

const PRIORITIES: readonly Priority[] = ['low', 'normal', 'high', 'urgent']

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isText(value: unknown): value is string {
  return typeof value === 'string' && value.trim() !== ''
}

function isPriority(value: unknown): value is Priority {
  return PRIORITIES.some((priority) => priority === value)
}

/**
 * Returns a ticket built from data the program did not create, such as a
 * server response, or null when the data does not describe a valid ticket.
 * The result is a new object with only the ticket's fields.
 */
export function parseTicket(value: unknown): Ticket | null {
  if (!isRecord(value)) return null
  const { id, subject, customer, priority, createdAt, status, assignee, resolution } = value
  if (!isText(id) || !isText(subject) || !isText(customer) || !isText(createdAt) || !isPriority(priority)) return null
  const base = { id, subject, customer, priority, createdAt }
  switch (status) {
    case 'open':
      return { ...base, status }
    case 'assigned':
      return isText(assignee) ? { ...base, status, assignee } : null
    case 'resolved':
      return isText(assignee) && isText(resolution) ? { ...base, status, assignee, resolution } : null
    default:
      return null
  }
}
