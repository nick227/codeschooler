import { parseTicket } from './parse.js'
import type { Result, Ticket } from './types.js'

/** The part of fetch this client uses, so the page and the checks can each pass their own. */
export type FetchLike = (
  url: string,
  init?: { method?: string; headers?: Record<string, string>; body?: string },
) => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>

export interface TicketList {
  tickets: Ticket[]
  /** How many records were left out because they are not valid tickets. */
  skipped: number
}

export class TicketApi {
  // TODO (milestone 2): keep the fetch function and base URL, and return a
  // Result from every method instead of throwing.
  constructor(options: { fetch: FetchLike; baseUrl?: string }) {
    void options
  }

  async list(): Promise<Result<TicketList>> {
    return { ok: false, error: 'The ticket client is not built yet' }
  }

  async assign(id: string, assignee: string): Promise<Result<Ticket>> {
    void id
    void assignee
    return { ok: false, error: 'The ticket client is not built yet' }
  }

  async resolve(id: string, resolution: string): Promise<Result<Ticket>> {
    void id
    void resolution
    return { ok: false, error: 'The ticket client is not built yet' }
  }
}
