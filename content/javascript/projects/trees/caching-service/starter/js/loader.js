// Cache-aside loader with in-flight request deduplication.

export function createCacheAside(cache, fetcher) {
  return {
    async getOrLoad(key, ttlMs) {
      // Return cached value if present; otherwise coalesce concurrent loads for the same key.
      return undefined;
    },
  };
}
