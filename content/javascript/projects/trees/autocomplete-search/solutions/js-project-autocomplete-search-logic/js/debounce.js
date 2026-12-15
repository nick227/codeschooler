// Pure timing helper. Keep DOM access out of this module.

export function debounce(fn, delayMs = 250) {
  let timerId = null;
  const wrapped = (...args) => {
    if (timerId !== null) clearTimeout(timerId);
    timerId = setTimeout(() => {
      timerId = null;
      fn(...args);
    }, delayMs);
  };
  wrapped.cancel = () => {
    if (timerId !== null) {
      clearTimeout(timerId);
      timerId = null;
    }
  };
  return wrapped;
}
