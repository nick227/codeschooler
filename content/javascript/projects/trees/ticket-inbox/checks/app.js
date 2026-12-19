// Ticket Inbox checks. The client gets a recording fetch or the simulated
// server, and the inbox gets a fake api whose answers the check decides.
import { bodyHtml } from 'virtual:project';
import { connect } from 'virtual:server';
import { createApp as createServerApp } from '../server/app.js';
import { parseTicket } from '../js/parse.js';
import { TicketApi } from '../js/api.js';
import { Store } from '../js/store.js';
import { statusCounts, visibleTickets } from '../js/inbox.js';
import { availableAction, describeStatus } from '../js/actions.js';
import { createInbox } from '../js/main.js';

const flush = async () => {
  for (let i = 0; i < 80; i++) await Promise.resolve();
};

const BASE = { subject: 'Cannot log in', customer: 'Ada Park', priority: 'high', createdAt: '2026-12-16T08:00:00Z' };
const OPEN = (id) => ({ ...BASE, id, status: 'open' });
const ASSIGNED = (id, assignee = 'Priya Nair') => ({ ...BASE, id, status: 'assigned', assignee });
const RESOLVED = (id) => ({ ...BASE, id, status: 'resolved', assignee: 'Priya Nair', resolution: 'Reset the password' });

function reply(status, body) {
  return { ok: status >= 200 && status < 300, status, json: async () => body };
}

/** A fetch that records each call and answers from a route table keyed by "METHOD url". */
function recordingFetch(routes) {
  const calls = [];
  const fetch = async (url, init = {}) => {
    const method = init.method ?? 'GET';
    calls.push([method, url, init.body ?? null]);
    if (method !== 'GET') calls.jsonHeader = (calls.jsonHeader ?? true) && /application\/json/.test(init.headers?.['content-type'] ?? '');
    const route = routes[`${method} ${url}`];
    return route ? route() : reply(404, { error: `No route ${method} ${url}` });
  };
  return { fetch, calls };
}

const outcome = async (run) => {
  try {
    const result = await run();
    return result.ok ? 'ok' : result.error;
  } catch {
    return 'threw';
  }
};

function mountPage() {
  const root = document.getElementById('preview-root');
  root.innerHTML = bodyHtml();
  const app = root.querySelector('#inbox-app');
  if (!app) throw new Error('index.html needs <main id="inbox-app">');
  return app;
}

const click = (element) => element.click();

// Milestone 1 — model and validate tickets

export function parseValid() {
  return [OPEN('T-1'), ASSIGNED('T-2', 'Sam Ortiz'), RESOLVED('T-3')].map((value) => {
    const ticket = parseTicket(value);
    return ticket && [ticket.id, ticket.status, ticket.assignee ?? null, ticket.resolution ?? null];
  });
}

export function parseRejects() {
  const { status: _status, ...noStatus } = OPEN('T-1');
  const { customer: _customer, ...noCustomer } = OPEN('T-1');
  const cases = {
    noStatus,
    unknownStatus: { ...OPEN('T-1'), status: 'pending' },
    assignedWithoutAssignee: { ...OPEN('T-1'), status: 'assigned' },
    blankAssignee: ASSIGNED('T-1', '  '),
    resolvedWithoutResolution: { ...ASSIGNED('T-1'), status: 'resolved' },
    unknownPriority: { ...OPEN('T-1'), priority: 'critical' },
    numericId: { ...OPEN('T-1'), id: 101 },
    noCustomer,
    text: 'T-1',
    nothing: null,
  };
  return Object.fromEntries(Object.entries(cases).map(([name, value]) => [name, parseTicket(value)]));
}

export function parseCopies() {
  const input = { ...OPEN('T-1'), internalNote: 'Customer is a reseller', resolution: 'left over from an import' };
  const ticket = parseTicket(input);
  return { sameObject: ticket === input, keys: ticket ? Object.keys(ticket).sort() : null };
}

// Milestone 2 — the API client returns Results

export async function apiContract() {
  const { fetch, calls } = recordingFetch({
    'GET /api/tickets': () => reply(200, { tickets: [OPEN('T-1'), ASSIGNED('T-2')] }),
    'POST /api/tickets/T%201/assign': () => reply(200, ASSIGNED('T 1', 'Sam Ortiz')),
    'POST /api/tickets/T-2/resolve': () => reply(200, RESOLVED('T-2')),
  });
  const api = new TicketApi({ fetch });
  const listed = await api.list();
  const assigned = await api.assign('T 1', 'Sam Ortiz');
  const resolved = await api.resolve('T-2', 'Reset the password');
  return {
    calls: [...calls],
    jsonHeader: calls.jsonHeader === true,
    listed: listed.ok ? listed.value.tickets.map((ticket) => ticket.id) : listed.error,
    assigned: assigned.ok ? [assigned.value.status, assigned.value.assignee] : assigned.error,
    resolved: resolved.ok ? [resolved.value.status, resolved.value.resolution] : resolved.error,
    fieldsHidden: Object.keys(api).length === 0,
  };
}

export async function apiSkipsInvalid() {
  const { status: _status, ...imported } = OPEN('T-099');
  const { fetch } = recordingFetch({ 'GET /api/tickets': () => reply(200, { tickets: [OPEN('T-1'), imported, 'not a ticket', ASSIGNED('T-2')] }) });
  const listed = await new TicketApi({ fetch }).list();
  return listed.ok ? { ids: listed.value.tickets.map((ticket) => ticket.id), skipped: listed.value.skipped } : listed.error;
}

export async function apiErrors() {
  const conflict = recordingFetch({ 'POST /api/tickets/T-3/assign': () => reply(409, { error: 'Resolved tickets cannot be reassigned' }) });
  const broken = recordingFetch({ 'GET /api/tickets': () => reply(500, 'Internal error') });
  const odd = recordingFetch({ 'GET /api/tickets': () => reply(200, { items: [] }) });
  const offline = async () => { throw new TypeError('Failed to fetch'); };
  return {
    conflict: await outcome(() => new TicketApi({ fetch: conflict.fetch }).assign('T-3', 'Sam Ortiz')),
    serverError: await outcome(() => new TicketApi({ fetch: broken.fetch }).list()),
    offline: await outcome(() => new TicketApi({ fetch: offline }).list()),
    unexpectedShape: (await outcome(() => new TicketApi({ fetch: odd.fetch }).list())) !== 'ok',
  };
}

export async function apiAgainstServer() {
  connect(createServerApp(), { log: false });
  const api = new TicketApi({ fetch: (url, init) => fetch(url, init) });
  const listed = await api.list();
  const assigned = await api.assign('T-101', 'Sam Ortiz');
  const resolved = await api.resolve('T-101', 'Sent a password reset link');
  return {
    listed: listed.ok,
    assigned: assigned.ok ? [assigned.value.status, assigned.value.assignee] : assigned.error,
    resolved: resolved.ok ? [resolved.value.status, resolved.value.resolution] : resolved.error,
  };
}

// Milestone 3 — generic store and selectors

export function storeBehaviour() {
  const store = new Store({ count: 0, label: 'a' });
  const seen = [];
  const before = store.state;
  const stop = store.subscribe((state) => seen.push(state.count));
  store.update({ count: 1 });
  stop();
  store.update({ label: 'b' });
  return { seen, before: before.count, after: [store.state.count, store.state.label], frozen: Object.isFrozen(store.state) };
}

const SAMPLE = () => [
  { ...OPEN('T-1'), priority: 'low', customer: 'Ada Park', subject: 'Printer offline', createdAt: '2026-12-14T09:00:00Z' },
  { ...ASSIGNED('T-2'), priority: 'urgent', customer: 'Bo Chen', subject: 'Site is down', createdAt: '2026-12-16T07:00:00Z' },
  { ...OPEN('T-3'), priority: 'urgent', customer: 'Cy Diaz', subject: 'Checkout fails', createdAt: '2026-12-15T07:00:00Z' },
  { ...RESOLVED('T-4'), priority: 'normal', customer: 'Ada Park', subject: 'Wrong invoice', createdAt: '2026-12-13T07:00:00Z' },
];

export function visibleCheck() {
  const tickets = SAMPLE();
  const ids = (list) => list.map((ticket) => ticket.id);
  return {
    all: ids(visibleTickets(tickets, { status: 'all', query: '' })),
    open: ids(visibleTickets(tickets, { status: 'open', query: '' })),
    query: ids(visibleTickets(tickets, { status: 'all', query: ' ADA ' })),
    byId: ids(visibleTickets(tickets, { status: 'all', query: 't-2' })),
    inputUnchanged: ids(tickets).join() === 'T-1,T-2,T-3,T-4',
  };
}

export function countsCheck() {
  return { sample: statusCounts(SAMPLE().slice(0, 3)), empty: statusCounts([]) };
}

// Milestone 4 — act on each status

export function describeCheck() {
  return [OPEN('T-1'), ASSIGNED('T-2', 'Sam Ortiz'), RESOLVED('T-3')].map(describeStatus);
}

export function actionCheck() {
  return [OPEN('T-1'), ASSIGNED('T-2'), RESOLVED('T-3')].map(availableAction);
}

export async function inboxFlow() {
  const app = mountPage();
  const calls = [];
  let failNext = false;
  const api = {
    list: async () => ({ ok: true, value: { tickets: [OPEN('T-1'), ASSIGNED('T-2')], skipped: 1 } }),
    assign: async (id, agent) => {
      calls.push(['assign', id, agent]);
      return { ok: true, value: { ...OPEN(id), status: 'assigned', assignee: agent } };
    },
    resolve: async (id, note) => {
      calls.push(['resolve', id, note]);
      if (failNext) return { ok: false, error: 'Assign the ticket before resolving it' };
      return { ok: true, value: { ...ASSIGNED(id), status: 'resolved', resolution: note } };
    },
  };
  const inbox = createInbox(app, { api, agent: 'Sam Ortiz' });
  await flush();
  const notice = app.querySelector('#notice').textContent;
  const loaded = inbox.store.state.tickets;

  click(app.querySelector('[data-id="T-1"]'));
  click(app.querySelector('[data-action="assign"]'));
  await flush();
  const afterAssign = app.querySelector('#detail-status').textContent;

  click(app.querySelector('[data-id="T-2"]'));
  app.querySelector('#resolution').value = 'Reset the password';
  click(app.querySelector('[data-action="resolve"]'));
  await flush();
  const resolvedTicket = inbox.store.state.tickets.find((ticket) => ticket.id === 'T-2');
  const afterResolve = [resolvedTicket.status, resolvedTicket.resolution ?? null];

  failNext = true;
  const kept = inbox.store.state.tickets;
  await inbox.act('resolve', 'T-1', 'Too early');
  const error = app.querySelector('#notice').textContent;
  inbox.dispose();
  return {
    notice,
    calls,
    afterAssign,
    afterResolve,
    loadedUnchanged: loaded.map((ticket) => ticket.status).join() === 'open,assigned',
    error,
    keptOnError: inbox.store.state.tickets === kept,
  };
}
