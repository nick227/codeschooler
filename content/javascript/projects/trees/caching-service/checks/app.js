import { createCache } from '../js/cache.js';
import { createClock } from '../js/clock.js';
import { createCacheAside } from '../js/loader.js';

export function testClockBasic() {
  let time = 1000;
  const clock = createClock(() => time);
  const before = clock.isExpired(1500);
  time = 1500;
  const atBoundary = clock.isExpired(1500);
  const never = clock.isExpired(null);
  return { now: clock.now(), before, atBoundary, never };
}

export function testTtlAndLruEviction() {
  let time = 0;
  const clock = createClock(() => time);
  const cache = createCache({ maxEntries: 2, defaultTtlMs: 1000, clock });
  cache.set('a', 1);
  cache.set('b', 2);
  const hitA = cache.get('a'); // 'a' becomes MRU, 'b' is LRU
  cache.set('c', 3, 5000); // evicts 'b', keeps 'c' alive longer
  const bAfterEvict = cache.get('b');
  time = 1000;
  const aAfterTtl = cache.get('a');
  return {
    hitA,
    bAfterEvict: bAfterEvict === undefined,
    aAfterTtl: aAfterTtl === undefined,
    stats: cache.stats(),
  };
}

export function testPrefixInvalidation() {
  let time = 0;
  const cache = createCache({ maxEntries: 5, clock: createClock(() => time) });
  cache.set('user:1', 'Ada');
  cache.set('user:2', 'Lin');
  cache.set('post:1', 'Hello');
  const removed = cache.invalidatePrefix('user:');
  return { removed, remaining: cache.entries().map((e) => e.key) };
}

export async function testCacheAsideCoalescing() {
  let time = 0;
  const cache = createCache({ maxEntries: 4, clock: createClock(() => time) });
  let fetchCalls = 0;
  const loader = createCacheAside(cache, async (key) => {
    fetchCalls++;
    return { id: key };
  });

  const [r1, r2] = await Promise.all([loader.getOrLoad('item:9'), loader.getOrLoad('item:9')]);
  const r3 = await loader.getOrLoad('item:9');
  return {
    fetchCalls,
    r1Id: r1.id,
    r2Id: r2.id,
    r3Id: r3.id,
    hits: cache.stats().hits,
  };
}
