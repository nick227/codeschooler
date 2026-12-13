// Counter rules. No DOM code in this file: every function takes numbers and
// returns numbers, so the rules are easy to check and reuse.

export const MIN = 0;
export const MAX = 100;

export function increment(count, step = 1) {
  return Math.min(MAX, count + step);
}

export function decrement(count, step = 1) {
  return Math.max(MIN, count - step);
}

export function canReset(count) {
  return count !== 0;
}
