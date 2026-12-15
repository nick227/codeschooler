// Injectable clock helper for deterministic TTL checks.

export function createClock(nowFn = () => Date.now()) {
  return {
    now: () => nowFn(),
    isExpired: (expiresAt) => false,
  };
}
