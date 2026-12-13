// Counter rules. No DOM code in this file: every function takes numbers and
// returns numbers, so the rules are easy to check and reuse.

export const MIN = 0;
export const MAX = 100;

export function increment(count, step = 1) {
  // Milestone 2: return the count increased by step.
  return count;
}

export function decrement(count, step = 1) {
  // Milestone 4: return the count decreased by step, never below MIN.
  return count;
}

export function canReset(count) {
  // Milestone 3: resetting only makes sense when the count is not already 0.
  return true;
}
