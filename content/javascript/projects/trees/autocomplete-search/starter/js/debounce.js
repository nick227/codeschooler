// Pure timing helper. Keep DOM access out of this module.

/**
 * Return a debounced wrapper around `fn` that waits `delayMs` after the
 * most recent call before invoking `fn`. Attach `.cancel()` to clear any
 * pending timeout.
 */
export function debounce(fn, delayMs = 250) {
  const wrapped = (...args) => {
    // Schedule fn after delayMs, clearing any earlier pending timer.
  };
  wrapped.cancel = () => {
    // Clear the pending timer if one is scheduled.
  };
  return wrapped;
}
