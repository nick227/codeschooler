// The composition root: the only file that creates the real dependencies.
import { TicketApi } from './api.js'
import { Store } from './store.js'
import { INITIAL_STATE, type StatusFilter } from './inbox.js'
import type { TicketAction } from './actions.js'
import { renderInbox } from './view.js'

export interface InboxOptions {
  api: Pick<TicketApi, 'list' | 'assign' | 'resolve'>
  /** The agent using the inbox; "Assign to me" assigns tickets to them. */
  agent: string
}

function element<T extends Element>(root: ParentNode, selector: string): T {
  const found = root.querySelector<T>(selector)
  if (!found) throw new Error(`index.html needs ${selector}`)
  return found
}

/** Mounts the inbox in root and loads the tickets. Returns handles for the page and for checks. */
export function createInbox(root: HTMLElement, { api, agent }: InboxOptions) {
  const store = new Store(INITIAL_STATE)
  const controller = new AbortController()
  const { signal } = controller
  const unsubscribe = store.subscribe((state) => renderInbox(root, state))

  const statusFilter = element<HTMLSelectElement>(root, '#status-filter')
  const search = element<HTMLInputElement>(root, '#search')
  statusFilter.addEventListener('change', () => {
    store.update({ filter: { ...store.state.filter, status: statusFilter.value as StatusFilter } })
  }, { signal })
  search.addEventListener('input', () => {
    store.update({ filter: { ...store.state.filter, query: search.value } })
  }, { signal })
  element(root, '#ticket-list').addEventListener('click', (event) => {
    const row = (event.target as Element).closest<HTMLElement>('[data-id]')
    if (row?.dataset.id) store.update({ selectedId: row.dataset.id })
  }, { signal })
  element(root, '#detail-actions').addEventListener('click', (event) => {
    const button = (event.target as Element).closest<HTMLElement>('[data-action]')
    const id = element<HTMLElement>(root, '#detail-actions').dataset.ticket
    if (!button || !id) return
    const note = root.querySelector<HTMLTextAreaElement>('#resolution')?.value ?? ''
    void act(button.dataset.action as TicketAction, id, note)
  }, { signal })

  async function load(): Promise<void> {
    store.update({ loading: true, error: '' })
    const listed = await api.list()
    if (listed.ok) store.update({ loading: false, tickets: listed.value.tickets, skipped: listed.value.skipped })
    else store.update({ loading: false, error: listed.error })
  }

  async function act(action: TicketAction, id: string, resolution = ''): Promise<void> {
    const result = action === 'assign' ? await api.assign(id, agent) : await api.resolve(id, resolution)
    if (!result.ok) {
      store.update({ error: result.error })
      return
    }
    // A new array, so anything holding the previous state still sees the old tickets.
    const updated = result.value
    store.update({ error: '', tickets: store.state.tickets.map((ticket) => (ticket.id === updated.id ? updated : ticket)) })
  }

  renderInbox(root, store.state)
  void load()

  return {
    store,
    load,
    act,
    dispose() {
      controller.abort()
      unsubscribe()
    },
  }
}

if (typeof document !== 'undefined') {
  const root = document.querySelector<HTMLElement>('#inbox-app')
  // Wrap fetch: calling the browser's fetch as a method of another object throws.
  if (root) createInbox(root, { api: new TicketApi({ fetch: (url, init) => fetch(url, init) }), agent: 'Sam Ortiz' })
}
