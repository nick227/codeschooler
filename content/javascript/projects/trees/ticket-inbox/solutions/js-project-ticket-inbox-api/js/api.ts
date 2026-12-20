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

const UNEXPECTED = 'The server sent a response the inbox cannot read'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

export class TicketApi {
  readonly #fetch: FetchLike
  readonly #baseUrl: string

  constructor({ fetch, baseUrl = '/api' }: { fetch: FetchLike; baseUrl?: string }) {
    this.#fetch = fetch
    this.#baseUrl = baseUrl
  }

  async list(): Promise<Result<TicketList>> {
    const body = await this.#request('/tickets')
    if (!body.ok) return body
    const records = isRecord(body.value) && Array.isArray(body.value.tickets) ? body.value.tickets : null
    if (!records) return { ok: false, error: UNEXPECTED }
    const tickets = records.map(parseTicket).filter((ticket): ticket is Ticket => ticket !== null)
    return { ok: true, value: { tickets, skipped: records.length - tickets.length } }
  }

  assign(id: string, assignee: string): Promise<Result<Ticket>> {
    return this.#change(`/tickets/${encodeURIComponent(id)}/assign`, { assignee })
  }

  resolve(id: string, resolution: string): Promise<Result<Ticket>> {
    return this.#change(`/tickets/${encodeURIComponent(id)}/resolve`, { resolution })
  }

  async #change(path: string, payload: Record<string, string>): Promise<Result<Ticket>> {
    const body = await this.#request(path, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload),
    })
    if (!body.ok) return body
    const ticket = parseTicket(body.value)
    return ticket ? { ok: true, value: ticket } : { ok: false, error: UNEXPECTED }
  }

  /** Every failure becomes a Result with a message the page can show. */
  async #request(path: string, init?: Parameters<FetchLike>[1]): Promise<Result<unknown>> {
    let response: Awaited<ReturnType<FetchLike>>
    try {
      response = await this.#fetch(this.#baseUrl + path, init)
    } catch {
      return { ok: false, error: 'The helpdesk could not be reached' }
    }
    const data: unknown = await response.json().catch(() => null)
    if (!response.ok) {
      const message = isRecord(data) && typeof data.error === 'string' ? data.error : `Request failed with status ${response.status}`
      return { ok: false, error: message }
    }
    return { ok: true, value: data }
  }
}
