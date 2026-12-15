// Prebuilt Cache Inspector UI. Learners implement clock.js, cache.js, and loader.js.
import { createCache } from './cache.js';
import { createCacheAside } from './loader.js';

export function mountInspector(root) {
  const cache = createCache({ maxEntries: 4, defaultTtlMs: 4000 });
  const loader = createCacheAside(cache, async (key) => ({ key, loadedAt: new Date().toISOString() }));
  const form = root.querySelector('#cache-form');
  const keyEl = root.querySelector('#cache-key');
  const valEl = root.querySelector('#cache-val');
  const ttlEl = root.querySelector('#cache-ttl');
  const logEl = root.querySelector('#cache-log');
  const listEl = root.querySelector('#cache-entries');

  function render(message) {
    if (message) logEl.textContent = message;
    const s = cache.stats();
    root.querySelector('#stat-hits').textContent = String(s.hits);
    root.querySelector('#stat-misses').textContent = String(s.misses);
    root.querySelector('#stat-evictions').textContent = String(s.evictions);
    root.querySelector('#stat-size').textContent = String(s.size);
    listEl.replaceChildren();
    for (const entry of cache.entries()) {
      const li = document.createElement('li');
      li.textContent = `${entry.key} = ${JSON.stringify(entry.value)}`;
      listEl.appendChild(li);
    }
  }

  form?.addEventListener('submit', (e) => {
    e.preventDefault();
    cache.set(keyEl.value.trim(), valEl.value, Number(ttlEl.value) || 4000);
    render(`Set "${keyEl.value.trim()}"`);
  });

  root.querySelector('#btn-get')?.addEventListener('click', () => {
    const val = cache.get(keyEl.value.trim());
    render(val === undefined ? `Miss for "${keyEl.value.trim()}"` : `Hit: ${JSON.stringify(val)}`);
  });

  root.querySelector('#btn-load')?.addEventListener('click', async () => {
    const val = await loader.getOrLoad(keyEl.value.trim(), Number(ttlEl.value) || 4000);
    render(`Loaded "${keyEl.value.trim()}": ${JSON.stringify(val)}`);
  });

  root.querySelector('#btn-prefix')?.addEventListener('click', () => {
    const removed = cache.invalidatePrefix('user:');
    render(`Invalidated ${removed} entries matching "user:"`);
  });

  render();
}

if (typeof document !== 'undefined') {
  const app = document.querySelector('#cache-app');
  if (app) mountInspector(app);
}
