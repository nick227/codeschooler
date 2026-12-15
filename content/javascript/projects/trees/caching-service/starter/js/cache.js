// Bounded in-memory cache with TTL expiration, LRU eviction, and prefix invalidation.
import { createClock } from './clock.js';

export function createCache({ maxEntries = 4, defaultTtlMs = 5000, clock = createClock() } = {}) {
  return {
    set(key, value, ttlMs = defaultTtlMs) {},
    get(key) { return undefined; },
    del(key) { return false; },
    invalidatePrefix(prefix) { return 0; },
    entries() { return []; },
    stats() { return { hits: 0, misses: 0, evictions: 0, size: 0 }; },
  };
}
