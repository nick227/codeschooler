import { createClock } from './clock.js';

export function createCache({ maxEntries = 4, defaultTtlMs = 5000, clock = createClock() } = {}) {
  const store = new Map();
  let hits = 0;
  let misses = 0;
  let evictions = 0;

  function pruneExpired() {
    for (const [k, item] of store.entries()) {
      if (clock.isExpired(item.expiresAt)) store.delete(k);
    }
  }

  return {
    set(key, value, ttlMs = defaultTtlMs) {
      pruneExpired();
      if (store.has(key)) {
        store.delete(key);
      } else if (store.size >= maxEntries) {
        const oldestKey = store.keys().next().value;
        if (oldestKey !== undefined) {
          store.delete(oldestKey);
          evictions++;
        }
      }
      const expiresAt = ttlMs > 0 ? clock.now() + ttlMs : null;
      store.set(key, { value, expiresAt });
    },
    get(key) {
      const item = store.get(key);
      if (!item) {
        misses++;
        return undefined;
      }
      if (clock.isExpired(item.expiresAt)) {
        store.delete(key);
        misses++;
        return undefined;
      }
      store.delete(key);
      store.set(key, item);
      hits++;
      return item.value;
    },
    del(key) {
      return store.delete(key);
    },
    invalidatePrefix(prefix) {
      let removed = 0;
      for (const key of Array.from(store.keys())) {
        if (String(key).startsWith(prefix)) {
          store.delete(key);
          removed++;
        }
      }
      return removed;
    },
    entries() {
      pruneExpired();
      return Array.from(store.entries()).map(([key, item]) => ({
        key,
        value: item.value,
        expiresAt: item.expiresAt,
      }));
    },
    stats() {
      pruneExpired();
      return { hits, misses, evictions, size: store.size };
    },
  };
}
