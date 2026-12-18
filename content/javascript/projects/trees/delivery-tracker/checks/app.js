// Delivery Tracker checks. Every collaborator is a fake the check controls:
// a recording fetch, an api whose requests resolve only when the check says
// so, and a scheduler whose refreshes run only on tick(). No real timers.
import { bodyHtml } from 'virtual:project';
import { connect } from 'virtual:server';
import { createApp as createServerApp } from '../server/app.js';
import { ApiError, ShipmentApi } from '../js/api-client.js';
import { TrackerStore } from '../js/store.js';
import { ShipmentSearch } from '../js/search.js';
import { ShipmentPanel } from '../js/detail-panel.js';
import { INITIAL_STATE, createApp } from '../js/main.js';

const flush = async () => {
  for (let i = 0; i < 80; i++) await Promise.resolve();
};

const errorName = (fn) => {
  try { fn(); return 'none'; } catch (error) { return error.name; }
};

const SHIPMENT = (id, recipient = 'Ada Park') => ({
  id, recipient, city: 'Portland', status: 'in_transit', eta: '2026-12-21',
  events: [{ at: '2026-12-16 09:10', label: 'Label created' }],
});

/** A fetch that records calls and answers from a small route table. */
function recordingFetch() {
  const calls = [];
  const fetch = async (url, init = {}) => {
    calls.push({ url, hasSignal: Boolean(init.signal) });
    if (url.startsWith('/api/shipments?q=')) return reply(200, { results: [{ id: 'DT-1003', recipient: 'Ada Lin', city: 'Austin', status: 'delayed' }] });
    if (url === '/api/shipments/DT-1001') return reply(200, SHIPMENT('DT-1001'));
    return reply(404, { error: 'No shipment NOPE' });
  };
  return { fetch, calls };
}

function reply(status, body) {
  return { ok: status >= 200 && status < 300, status, json: async () => body };
}

/** An api whose requests stay pending until the check resolves or rejects them. */
function deferredApi() {
  const requests = [];
  const pending = (kind, arg, options = {}) => new Promise((resolve, reject) => {
    requests.push({ kind, arg, signal: options.signal, resolve, reject });
  });
  return {
    requests,
    search: (query, options) => pending('search', query, options),
    get: (id, options) => pending('get', id, options),
  };
}

/** A scheduler whose tasks run only when tick() is called. */
function fakeScheduler() {
  const tasks = [];
  return {
    every(ms, task) {
      const entry = { ms, task, active: true };
      tasks.push(entry);
      return () => { entry.active = false; };
    },
    tick() { for (const entry of tasks.filter((t) => t.active)) entry.task(); },
    active: () => tasks.filter((t) => t.active).length,
  };
}

function mountPage() {
  const root = document.getElementById('preview-root');
  root.innerHTML = bodyHtml();
  const app = root.querySelector('#tracker-app');
  if (!app) throw new Error('index.html needs <main id="tracker-app">');
  return app;
}

function typeQuery(app, value) {
  const input = app.querySelector('#search-input');
  input.value = value;
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

const resultIds = (app) => Array.from(app.querySelectorAll('#results [data-id]'), (button) => button.dataset.id);

// Milestone 1 — ShipmentApi

export function apiRequiresFetch() {
  try { new ShipmentApi({ baseUrl: '/api' }); return { name: 'none', namesFetch: false }; }
  catch (error) { return { name: error.name, namesFetch: /fetch/.test(error.message) }; }
}

export async function apiContract() {
  // Modules get the simulated fetch by default, so a client that ignores the
  // injected function never reaches this recording fake.
  const { fetch, calls } = recordingFetch();
  const api = new ShipmentApi({ fetch });
  const signal = new AbortController().signal;
  const found = await api.search('ada lin', { signal });
  const shipment = await api.get('DT-1001', { signal });
  let notFound = null;
  try { await api.get('NOPE'); } catch (error) {
    notFound = { name: error.name, status: error.status, isApiError: error instanceof ApiError, isError: error instanceof Error };
  }
  return {
    calls: calls.map((c) => [c.url, c.hasSignal]),
    found: found.map((s) => s.id),
    shipment: shipment.id,
    notFound,
    fieldsHidden: Object.keys(api).length === 0,
  };
}

export async function apiAgainstServer() {
  connect(createServerApp(), { log: false });
  const api = new ShipmentApi({ fetch: (url, init) => fetch(url, init) });
  const found = (await api.search('ada')).map((s) => s.id);
  const shipment = await api.get('DT-1002');
  const failure = await api.search('fail').then(() => null, (error) => [error.name, error.status]);
  const controller = new AbortController();
  controller.abort();
  const aborted = await api.get('DT-1001', { signal: controller.signal }).then(() => 'resolved', (error) => error.name);
  return { found, status: shipment.status, failure, aborted };
}

// Milestone 2 — TrackerStore

export function storeNotifies() {
  const store = new TrackerStore({ count: 0, label: 'a' });
  const trace = [];
  const stopA = store.subscribe((state) => trace.push(`a:${state.count}`));
  store.subscribe((state) => trace.push(`b:${state.count}`));
  store.update({ count: 1 });
  store.update({ count: 1 });
  stopA();
  stopA();
  store.update({ count: 2, label: 'b' });
  const state = store.state;
  return {
    trace,
    state: { count: state.count, label: state.label },
    frozen: Object.isFrozen(state),
    keys: Object.keys(store),
    json: JSON.stringify(store),
  };
}

export function storeUnsubscribeDuringNotify() {
  const store = new TrackerStore({ count: 0 });
  const trace = [];
  const stopFirst = store.subscribe(() => { trace.push('first'); stopFirst(); });
  store.subscribe((state) => trace.push(`second saw ${store.state.count === state.count ? 'current' : 'stale'} state`));
  store.update({ count: 1 });
  store.update({ count: 2 });
  const other = new TrackerStore({ count: 0 });
  const twice = [];
  const listener = () => twice.push('called');
  const stopOne = other.subscribe(listener);
  other.subscribe(listener);
  stopOne();
  stopOne();
  other.update({ count: 1 });
  return { trace, sameFunctionTwice: twice.length };
}

export function storeDrivesResults() {
  const app = mountPage();
  const handle = createApp(app, { api: deferredApi(), scheduler: fakeScheduler() });
  handle.store.update({ query: 'ada', status: 'ready', results: [{ id: 'DT-1001', recipient: 'Ada Park', city: 'Portland', status: 'in_transit' }] });
  const shown = resultIds(app);
  handle.store.update({ status: 'ready', results: [] });
  const empty = app.querySelector('#search-status').textContent;
  handle.dispose();
  return { shown, empty };
}

// Milestone 3 — ShipmentSearch

export async function searchLatestWins() {
  const api = deferredApi();
  const store = new TrackerStore(INITIAL_STATE);
  const search = new ShipmentSearch({ api, store });
  search.search('ad');
  search.search('ada');
  await flush();
  const [older, newer] = api.requests;
  const statusWhileLoading = store.state.status;
  newer.resolve([{ id: 'DT-1001' }, { id: 'DT-1003' }]);
  await flush();
  // The fake ignores the signal, so the older request can still resolve late.
  older.resolve([{ id: 'DT-9999' }]);
  await flush();
  return {
    queries: api.requests.map((r) => r.arg),
    olderAborted: Boolean(older.signal && older.signal.aborted),
    newerAborted: Boolean(newer.signal && newer.signal.aborted),
    statusWhileLoading,
    results: store.state.results.map((s) => s.id),
    status: store.state.status,
  };
}

export async function searchErrorsAndEmpty() {
  const api = deferredApi();
  const store = new TrackerStore(INITIAL_STATE);
  const search = new ShipmentSearch({ api, store });
  const missing = [errorName(() => new ShipmentSearch({ store })), errorName(() => new ShipmentSearch({ api }))];
  search.search('fail');
  await flush();
  api.requests[0].reject(new ApiError(500, 'Search is temporarily unavailable'));
  await flush();
  const failed = [store.state.status, store.state.error];
  // A newer search aborts the older one, which then rejects with AbortError,
  // as fetch does. That rejection is expected and must not show an error.
  search.search('ada');
  search.search('adam');
  await flush();
  const abort = new Error('aborted');
  abort.name = 'AbortError';
  api.requests[1].reject(abort);
  await flush();
  const afterAbort = [store.state.status, store.state.error, store.state.query];
  search.search('   ');
  await flush();
  return { missing, failed, afterAbort, requestsAfterEmpty: api.requests.length, empty: [store.state.status, store.state.results.length] };
}

export async function searchDisposeAndUi() {
  const api = deferredApi();
  const store = new TrackerStore(INITIAL_STATE);
  const search = new ShipmentSearch({ api, store });
  search.search('ada');
  await flush();
  search.dispose();
  search.dispose();
  api.requests[0].resolve([{ id: 'DT-1001' }]);
  await flush();
  const disposed = { aborted: Boolean(api.requests[0].signal && api.requests[0].signal.aborted), results: store.state.results.length };

  const app = mountPage();
  const uiApi = deferredApi();
  const handle = createApp(app, { api: uiApi, scheduler: fakeScheduler() });
  typeQuery(app, 'ada');
  await flush();
  const searching = app.querySelector('#search-status').textContent;
  uiApi.requests[0].resolve([{ id: 'DT-1001', recipient: 'Ada Park', city: 'Portland', status: 'in_transit' }]);
  await flush();
  const shown = resultIds(app);
  handle.dispose();
  return { disposed, searching, shown };
}

// Milestone 4 — ShipmentPanel and teardown

export async function panelLifecycle() {
  const app = mountPage();
  const detail = app.querySelector('#detail');
  const api = deferredApi();
  const scheduler = fakeScheduler();
  const missingApi = errorName(() => new ShipmentPanel(detail, { scheduler, shipmentId: 'DT-1001' }));
  const panel = new ShipmentPanel(detail, { api, scheduler, shipmentId: 'DT-1001' });
  const before = panel.state;
  panel.start();
  panel.start();
  await flush();
  const afterStart = { state: panel.state, requests: api.requests.length, scheduled: scheduler.active(), hidden: detail.hidden };
  api.requests[0].resolve(SHIPMENT('DT-1001'));
  await flush();
  const title = detail.querySelector('#detail-title').textContent;
  detail.querySelector('[data-action=refresh]').click();
  scheduler.tick();
  await flush();
  const refreshes = api.requests.length;
  const refreshAborted = Boolean(api.requests[1].signal && api.requests[1].signal.aborted);
  panel.dispose();
  panel.dispose();
  detail.querySelector('[data-action=refresh]').click();
  scheduler.tick();
  await flush();
  return {
    missingApi,
    before,
    afterStart,
    title,
    refreshes,
    refreshAborted,
    afterDispose: {
      state: panel.state,
      requests: api.requests.length,
      scheduled: scheduler.active(),
      inFlightAborted: Boolean(api.requests[2].signal && api.requests[2].signal.aborted),
      hidden: detail.hidden,
    },
    restart: errorName(() => panel.start()),
  };
}

export async function appSwitchesPanels() {
  const app = mountPage();
  const api = deferredApi();
  const scheduler = fakeScheduler();
  const handle = createApp(app, { api, scheduler });
  handle.select('DT-1001');
  handle.select('DT-1002');
  await flush();
  const [first, second] = api.requests;
  second.resolve(SHIPMENT('DT-1002', 'Ben Ortiz'));
  await flush();
  first.resolve(SHIPMENT('DT-1001'));
  await flush();
  const title = app.querySelector('#detail-title').textContent;
  app.querySelector('[data-action=refresh]').click();
  await flush();
  const afterSwitch = {
    firstAborted: Boolean(first.signal && first.signal.aborted),
    scheduled: scheduler.active(),
    title,
    refreshedIds: api.requests.slice(2).map((r) => r.arg),
  };
  handle.dispose();
  handle.dispose();
  typeQuery(app, 'ada');
  scheduler.tick();
  await flush();
  return {
    afterSwitch,
    afterDispose: {
      requests: api.requests.length - 3,
      scheduled: scheduler.active(),
      refreshAborted: Boolean(api.requests[2].signal && api.requests[2].signal.aborted),
      hidden: app.querySelector('#detail').hidden,
    },
  };
}
