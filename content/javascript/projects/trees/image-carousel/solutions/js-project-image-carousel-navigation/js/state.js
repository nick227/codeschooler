// Pure carousel index and gesture math. Keep DOM access out of this module.

/** Wrap any integer index into [0, total - 1], or 0 when total <= 0. */
export function wrapIndex(index, total) {
  if (!Number.isFinite(total) || total <= 0) return 0;
  return ((index % total) + total) % total;
}

/** Return the wrapped index after moving one slide forward. */
export function nextIndex(current, total) {
  return wrapIndex(current + 1, total);
}

/** Return the wrapped index after moving one slide backward. */
export function prevIndex(current, total) {
  return wrapIndex(current - 1, total);
}

/**
 * Translate a horizontal drag distance into 'next', 'prev', or null.
 * Dragging left (deltaX <= -threshold) advances to 'next';
 * dragging right (deltaX >= threshold) returns to 'prev'.
 */
export function swipeDirection(deltaX, threshold = 40) {
  if (!Number.isFinite(deltaX)) return null;
  if (deltaX <= -threshold) return 'next';
  if (deltaX >= threshold) return 'prev';
  return null;
}
