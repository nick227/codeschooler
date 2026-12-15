export function createCacheAside(cache, fetcher) {
  const inflight = new Map();
  return {
    async getOrLoad(key, ttlMs) {
      const cached = cache.get(key);
      if (cached !== undefined) return cached;
      if (inflight.has(key)) return inflight.get(key);

      const pending = Promise.resolve()
        .then(() => fetcher(key))
        .then((value) => {
          cache.set(key, value, ttlMs);
          return value;
        })
        .finally(() => {
          inflight.delete(key);
        });

      inflight.set(key, pending);
      return pending;
    },
  };
}
