import { describe, expect, it } from 'vitest'
import { linkProjectModules } from '../linker'
import { VirtualFileSystem } from '../vfs'

const server = `import { createServer } from 'virtual:server';
import { createStore } from './store.js';

export function createApp(store = createStore()) {
  const app = createServer();
  app.use('/api/private', (req, res, next) => {
    if (req.headers.authorization !== 'Bearer ok') return res.status(401).json({ error: 'Sign in first' });
    next();
  });
  app.get('/api/items', (req, res) => {
    const q = (req.query.q || '').toLowerCase();
    res.json(store.list().filter((item) => item.title.toLowerCase().includes(q)));
  });
  app.post('/api/items', async (req, res) => {
    if (!req.body || typeof req.body.title !== 'string' || !req.body.title.trim()) {
      return res.status(422).json({ error: 'title is required' });
    }
    res.status(201).json(store.add(req.body.title.trim()));
  });
  app.delete('/api/items/:id', (req, res) => {
    if (!store.remove(Number(req.params.id))) return res.status(404).json({ error: 'not found' });
    res.status(204).end();
  });
  app.get('/api/private/me', (req, res) => res.json({ name: 'Ada' }));
  app.get('/api/boom', () => { throw new Error('kaboom'); });
  app.get('/api/silent', () => {});
  return app;
}
export const app = createApp();
`
const store = `export function createStore() {
  let nextId = 1;
  const items = [];
  return {
    list: () => items.slice(),
    add(title) { const item = { id: nextId++, title }; items.push(item); return item; },
    remove(id) { const index = items.findIndex((item) => item.id === id); if (index === -1) return false; items.splice(index, 1); return true; },
  };
}
`
const client = `export async function addItem(title) {
  const response = await fetch('/api/items', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title }) });
  return { status: response.status, body: await response.json() };
}
export async function search(q) {
  const response = await fetch('/api/items?q=' + encodeURIComponent(q));
  return response.json();
}
export async function external() {
  try { await fetch('https://example.com/data'); return 'reached'; } catch (error) { return error.message; }
}
`
const harness = `import { createApp } from '../server/app.js';
import { request } from 'virtual:server';
import { addItem, search, external } from '../js/api.js';
export async function scenario() {
  const app = createApp();
  const results = [];
  results.push((await request(app, 'POST', '/api/items', { title: '  Milk ' })).status);
  results.push((await request(app, 'POST', '/api/items', { title: '' })).status);
  results.push((await request(app, 'GET', '/api/items?q=mil')).body.length);
  results.push((await request(app, 'DELETE', '/api/items/1')).status);
  results.push((await request(app, 'DELETE', '/api/items/1')).status);
  results.push((await request(app, 'GET', '/api/private/me')).status);
  results.push((await request(app, 'GET', '/api/private/me', undefined, { Authorization: 'Bearer ok' })).body.name);
  results.push((await request(app, 'GET', '/api/boom')).body.error);
  results.push((await request(app, 'GET', '/api/silent')).status);
  results.push((await request(app, 'GET', '/api/nothing')).status);
  return results;
}
export async function clientFlow() {
  const created = await addItem('Bread');
  const found = await search('bre');
  return [created.status, created.body.title, found.length, await external()];
}
`

describe('virtual:server', () => {
  const vfs = new VirtualFileSystem([
    { path: '/server/app.js', content: server },
    { path: '/server/store.js', content: store },
    { path: '/js/api.js', content: client },
    { path: '/__checks__/api.js', content: harness },
  ])
  const linked = linkProjectModules(vfs, '/__checks__/api.js', { virtualApi: true, serverEntry: '/server/app.js', connectOptions: { log: false } })

  it('routes, validates, parses params/query/body, and maps errors to status codes', async () => {
    const result = await new Function(`${linked.source}; return scenario();`)()
    expect(result).toEqual([201, 422, 1, 204, 404, 401, 'Ada', 'kaboom', 500, 404])
  })

  it('routes client fetch() to the auto-connected app and blocks real network URLs', async () => {
    const result = await new Function(`${linked.source}; return clientFlow();`)()
    expect(result[0]).toBe(201)
    expect(result[1]).toBe('Bread')
    expect(result[2]).toBe(1)
    expect(result[3]).toMatch(/Network access is disabled/)
  })
})

describe('virtual:server fetch cancellation', () => {
  const abortServer = `import { createServer } from 'virtual:server';
export const calls = [];
export const app = createServer();
app.get('/api/ping', (req, res) => { calls.push(req.query.n); res.json({ n: req.query.n }); });
`
  const abortClient = `export async function attempt(n, signal) {
  try {
    const response = await fetch('/api/ping?n=' + n, { signal });
    return 'ok:' + (await response.json()).n;
  } catch (error) {
    return error.name + ':' + (error instanceof Error);
  }
}
`
  const abortHarness = `import { calls } from '../server/app.js';
import { attempt } from '../js/api.js';
export async function scenario() {
  const log = [];
  const before = new AbortController();
  before.abort();
  log.push(await attempt(1, before.signal));

  const during = new AbortController();
  const pending = attempt(2, during.signal);
  during.abort();
  log.push(await pending);

  const after = new AbortController();
  log.push(await attempt(3, after.signal));
  after.abort();

  const custom = new AbortController();
  const withReason = fetch('/api/ping?n=4', { signal: custom.signal }).catch((reason) => reason);
  custom.abort('stale');
  log.push(await withReason);

  log.push(await attempt(5));
  log.push(calls.join(','));
  return log;
}
`
  const linkWith = (latencyMs: number) => linkProjectModules(new VirtualFileSystem([
    { path: '/server/app.js', content: abortServer },
    { path: '/js/api.js', content: abortClient },
    { path: '/__checks__/abort.js', content: abortHarness },
  ]), '/__checks__/abort.js', { virtualApi: true, serverEntry: '/server/app.js', connectOptions: { log: false, latencyMs } })

  // Aborting before dispatch never reaches the server, and a pending fetch
  // rejects with the signal's reason, as the platform's fetch does.
  it('rejects with AbortError when the signal aborts before dispatch (no latency)', async () => {
    const result = await new Function(`${linkWith(0).source}; return scenario();`)()
    expect(result).toEqual(['AbortError:true', 'AbortError:true', 'ok:3', 'stale', 'ok:5', '3,5'])
  })

  it('rejects during simulated latency without calling the server', async () => {
    const result = await new Function(`${linkWith(20).source}; return scenario();`)()
    expect(result).toEqual(['AbortError:true', 'AbortError:true', 'ok:3', 'stale', 'ok:5', '3,5'])
  })
})
