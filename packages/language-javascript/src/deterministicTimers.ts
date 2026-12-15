/**
 * Deterministic, bounded timer queue for evaluation hosts (QuickJS authority
 * and browser DOM Check). Preview and ungraded Run continue to use real timers.
 */

export const DETERMINISTIC_TIMERS_FACTORY = String.raw`(() => {
  const MAX_ACTIVE_TIMERS = 1000;
  const MAX_TIMER_STEPS = 10000;
  let now = 0;
  let nextId = 1;
  let orderSeq = 1;
  const timers = new Map();

  const normalizeDelay = (delay) => {
    const n = Number(delay);
    if (!Number.isFinite(n) || n < 0) return 0;
    return Math.floor(n);
  };

  const schedule = (fn, delay, interval, args) => {
    if (typeof fn !== 'function') {
      throw new TypeError('Timer callback must be a function');
    }
    if (timers.size >= MAX_ACTIVE_TIMERS) {
      throw new Error('Deterministic timer limit exceeded (' + MAX_ACTIVE_TIMERS + ' active timers)');
    }
    const id = nextId++;
    const ms = normalizeDelay(delay);
    timers.set(id, {
      id,
      fn,
      delay: ms,
      interval: Boolean(interval),
      nextAt: now + ms,
      seq: orderSeq++,
      args,
    });
    return id;
  };

  const clearTimer = (id) => {
    if (id === undefined || id === null) return;
    timers.delete(Number(id));
  };

  const nextDueTimer = (targetTime) => {
    let best = null;
    for (const entry of timers.values()) {
      if (entry.nextAt > targetTime) continue;
      if (!best || entry.nextAt < best.nextAt || (entry.nextAt === best.nextAt && entry.seq < best.seq)) {
        best = entry;
      }
    }
    return best;
  };

  const advance = (ms) => {
    const delta = normalizeDelay(ms);
    const targetTime = now + delta;
    let steps = 0;
    while (true) {
      const entry = nextDueTimer(targetTime);
      if (!entry) break;
      steps++;
      if (steps > MAX_TIMER_STEPS) {
        throw new Error('Deterministic timer step limit exceeded (' + MAX_TIMER_STEPS + ' callbacks)');
      }
      now = entry.nextAt;
      if (entry.interval) {
        const stepDelay = entry.delay > 0 ? entry.delay : 1;
        entry.nextAt = now + stepDelay;
        entry.seq = orderSeq++;
      } else {
        timers.delete(entry.id);
      }
      entry.fn.apply(undefined, entry.args);
    }
    now = targetTime;
    return steps;
  };

  const runPending = () => advance(0);

  const api = {
    setTimeout: function (fn, delay) {
      return schedule(fn, delay, false, Array.prototype.slice.call(arguments, 2));
    },
    clearTimeout: clearTimer,
    setInterval: function (fn, delay) {
      return schedule(fn, delay, true, Array.prototype.slice.call(arguments, 2));
    },
    clearInterval: clearTimer,
    now: () => now,
    advance,
    runPending,
    activeCount: () => timers.size,
  };

  const g = typeof globalThis !== 'undefined' ? globalThis : self;
  g.setTimeout = api.setTimeout;
  g.clearTimeout = api.clearTimeout;
  g.setInterval = api.setInterval;
  g.clearInterval = api.clearInterval;
  g.__ct_timers = api;
  if (typeof window !== 'undefined' && window !== g) {
    window.setTimeout = api.setTimeout;
    window.clearTimeout = api.clearTimeout;
    window.setInterval = api.setInterval;
    window.clearInterval = api.clearInterval;
    window.__ct_timers = api;
  }
  return api;
})()`

/** Prelude injected before linked learner code when `capabilities.timers` is true in evaluation. */
export function deterministicTimersPrelude(): string {
  return `var __ct_timers = ${DETERMINISTIC_TIMERS_FACTORY};\n`
}
