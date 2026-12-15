export function createClock(nowFn = () => Date.now()) {
  return {
    now: () => nowFn(),
    isExpired: (expiresAt) => expiresAt !== null && nowFn() >= expiresAt,
  };
}
