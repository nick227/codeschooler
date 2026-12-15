// Pure carousel index and gesture math. Keep DOM access out of this module.

/** Wrap any integer index into [0, total - 1], or 0 when total <= 0. */
export function wrapIndex(index, total) {
  return 0;
}

/** Return the wrapped index after moving one slide forward. */
export function nextIndex(current, total) {
  return 0;
}

/** Return the wrapped index after moving one slide backward. */
export function prevIndex(current, total) {
  return 0;
}

/**
 * Translate a horizontal drag distance into 'next', 'prev', or null.
 * Dragging left (deltaX <= -threshold) advances to 'next';
 * dragging right (deltaX >= threshold) returns to 'prev'.
 */
export function swipeDirection(deltaX, threshold = 40) {
  return null;
}
