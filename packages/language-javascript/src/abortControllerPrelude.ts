/**
 * Browsers (and Node) provide AbortController, AbortSignal, EventTarget,
 * Event, CustomEvent, DOMException and queueMicrotask; the QuickJS authority
 * provides none of them. This prelude defines faithful versions so learner
 * code that cancels work or subscribes to events is judged the same way on
 * the server as in the browser Worker.
 *
 * Each global is installed only when it is missing, so a real platform
 * implementation always wins. Behaviour is pinned by the shared parity
 * corpus (`abortParityCorpus.ts`), which runs against Node's native
 * implementation, this prelude inside QuickJS, and a real browser.
 *
 * Known differences: error messages are not the platform's exact wording
 * (they differ between browsers too), events carry no `timeStamp`, there is
 * no capture or bubbling (targets have no tree), and an exception thrown by a
 * listener is swallowed instead of being reported to the host, so the rest of
 * the dispatch still runs, as in browsers.
 *
 * In the DOM environment the minimal DOM prelude runs first and its `Event`
 * stays global; this prelude's `dispatchEvent` accepts either event type.
 */
export function abortControllerPrelude(): string {
  return String.raw`(() => {
  const g = globalThis;
  const install = (name, value) => {
    if (typeof g[name] === 'function') return;
    Object.defineProperty(g, name, { value, writable: true, configurable: true, enumerable: false });
  };
  const tag = (C, name) => Object.defineProperty(C.prototype, Symbol.toStringTag, { value: name, configurable: true });

  class DOMException extends Error {
    constructor(message = '', name = 'Error') {
      super(String(message));
      Object.defineProperty(this, 'name', { value: String(name), writable: true, configurable: true });
    }
    get code() {
      return ({ AbortError: 20, TimeoutError: 23, InvalidStateError: 11, NotSupportedError: 9 })[this.name] || 0;
    }
  }
  install('DOMException', DOMException);
  const DOMExceptionCtor = g.DOMException;

  const eventState = new WeakMap();
  class Event {
    constructor(type, init) {
      if (arguments.length === 0) throw new TypeError("Failed to construct 'Event': 1 argument required.");
      const options = init == null ? {} : init;
      eventState.set(this, {
        type: String(type),
        bubbles: Boolean(options.bubbles),
        cancelable: Boolean(options.cancelable),
        composed: Boolean(options.composed),
        canceled: false,
        target: null,
        currentTarget: null,
        phase: 0,
        stop: false,
        stopImmediate: false,
      });
    }
    get type() { return eventState.get(this).type; }
    get target() { return eventState.get(this).target; }
    get srcElement() { return eventState.get(this).target; }
    get currentTarget() { return eventState.get(this).currentTarget; }
    get eventPhase() { return eventState.get(this).phase; }
    get bubbles() { return eventState.get(this).bubbles; }
    get cancelable() { return eventState.get(this).cancelable; }
    get composed() { return eventState.get(this).composed; }
    get defaultPrevented() { return eventState.get(this).canceled; }
    get isTrusted() { return false; }
    get cancelBubble() { return eventState.get(this).stop; }
    composedPath() { const s = eventState.get(this); return s.currentTarget ? [s.currentTarget] : []; }
    preventDefault() { const s = eventState.get(this); if (s.cancelable) s.canceled = true; }
    stopPropagation() { eventState.get(this).stop = true; }
    stopImmediatePropagation() { const s = eventState.get(this); s.stop = true; s.stopImmediate = true; }
  }
  Object.assign(Event, { NONE: 0, CAPTURING_PHASE: 1, AT_TARGET: 2, BUBBLING_PHASE: 3 });
  tag(Event, 'Event');
  install('Event', Event);

  // Extend whichever Event is global (the minimal DOM's in the DOM environment)
  // so that a CustomEvent is also an instance of the global Event, as in browsers.
  const BaseEvent = g.Event;
  class CustomEvent extends BaseEvent {
    constructor(type, init) {
      if (arguments.length === 0) throw new TypeError("Failed to construct 'CustomEvent': 1 argument required.");
      super(type, init);
      const detail = init == null || init.detail === undefined ? null : init.detail;
      Object.defineProperty(this, '__detail', { value: detail, enumerable: false });
    }
    get detail() { return this.__detail; }
  }
  tag(CustomEvent, 'CustomEvent');
  install('CustomEvent', CustomEvent);

  const registries = new WeakMap();
  const registryOf = (target) => {
    let registry = registries.get(target);
    if (!registry) { registry = new Map(); registries.set(target, registry); }
    return registry;
  };
  const flatten = (options) => (typeof options === 'boolean' ? { capture: options } : options == null ? {} : options);

  class EventTarget {
    addEventListener(type, callback, options) {
      if (callback == null) return;
      const { capture = false, once = false, signal } = flatten(options);
      if (signal !== undefined && signal !== null) {
        if (!signalState.has(signal)) throw new TypeError("Failed to execute 'addEventListener': member signal is not of type AbortSignal.");
        if (signalState.get(signal).aborted) return;
      }
      const name = String(type);
      const registry = registryOf(this);
      let list = registry.get(name);
      if (!list) { list = []; registry.set(name, list); }
      if (list.some((entry) => entry.callback === callback && entry.capture === Boolean(capture))) return;
      const entry = { callback, capture: Boolean(capture), once: Boolean(once), removed: false };
      list.push(entry);
      if (signal) signalState.get(signal).algorithms.push(() => this.removeEventListener(name, callback, { capture: entry.capture }));
    }
    removeEventListener(type, callback, options) {
      const capture = Boolean(flatten(options).capture);
      const list = registryOf(this).get(String(type));
      if (!list) return;
      const index = list.findIndex((entry) => entry.callback === callback && entry.capture === capture);
      if (index === -1) return;
      list[index].removed = true;
      list.splice(index, 1);
    }
    dispatchEvent(event) {
      if (event === null || typeof event !== 'object' || typeof event.type !== 'string') {
        throw new TypeError("Failed to execute 'dispatchEvent': parameter 1 is not of type 'Event'.");
      }
      const own = eventState.get(event);
      if (own) { own.target = this; own.currentTarget = this; own.phase = 2; }
      else { try { event.target = this; event.currentTarget = this; event.eventPhase = 2; } catch (error) {} }
      const list = registryOf(this).get(event.type);
      for (const entry of list ? list.slice() : []) {
        if (entry.removed) continue;
        if (entry.once) this.removeEventListener(event.type, entry.callback, { capture: entry.capture });
        try {
          if (typeof entry.callback === 'function') entry.callback.call(this, event);
          else if (entry.callback && typeof entry.callback.handleEvent === 'function') entry.callback.handleEvent(event);
        } catch (error) {
          // Browsers report the error and keep dispatching to later listeners.
        }
        if (own ? own.stopImmediate : event.__immediate) break;
      }
      if (own) { own.currentTarget = null; own.phase = 0; }
      else { try { event.currentTarget = null; event.eventPhase = 0; } catch (error) {} }
      return !event.defaultPrevented;
    }
  }
  tag(EventTarget, 'EventTarget');
  install('EventTarget', EventTarget);

  const signalState = new WeakMap();
  let constructing = false;
  const abortReason = () => new DOMExceptionCtor('signal is aborted without reason', 'AbortError');

  class AbortSignal extends EventTarget {
    constructor() {
      if (!constructing) throw new TypeError('Illegal constructor');
      super();
      signalState.set(this, { aborted: false, reason: undefined, algorithms: [], onabort: null, handlerInstalled: false });
    }
    get aborted() { return signalState.get(this).aborted; }
    get reason() { return signalState.get(this).reason; }
    throwIfAborted() { const s = signalState.get(this); if (s.aborted) throw s.reason; }
    get onabort() { return signalState.get(this).onabort; }
    set onabort(handler) {
      const s = signalState.get(this);
      s.onabort = typeof handler === 'function' ? handler : null;
      if (s.onabort && !s.handlerInstalled) {
        s.handlerInstalled = true;
        const signal = this;
        this.addEventListener('abort', function (event) { const current = signalState.get(signal).onabort; if (current) current.call(signal, event); });
      }
    }
    static abort(reason) {
      const signal = createSignal();
      abortSignal(signal, reason);
      return signal;
    }
    static timeout(milliseconds) {
      if (typeof g.setTimeout !== 'function') throw new TypeError('AbortSignal.timeout needs timers, which this runtime does not provide.');
      const signal = createSignal();
      g.setTimeout(() => abortSignal(signal, new DOMExceptionCtor('signal timed out', 'TimeoutError')), milliseconds);
      return signal;
    }
    static any(signals) {
      const result = createSignal();
      const sources = Array.from(signals);
      for (const source of sources) {
        if (!signalState.has(source)) throw new TypeError("Failed to execute 'any': member is not of type AbortSignal.");
      }
      const already = sources.find((source) => signalState.get(source).aborted);
      if (already) {
        const s = signalState.get(result);
        s.aborted = true;
        s.reason = signalState.get(already).reason;
        return result;
      }
      for (const source of sources) signalState.get(source).algorithms.push(() => abortSignal(result, signalState.get(source).reason));
      return result;
    }
  }
  tag(AbortSignal, 'AbortSignal');

  const createSignal = () => {
    constructing = true;
    try { return new AbortSignal(); } finally { constructing = false; }
  };
  const abortSignal = (signal, reason) => {
    const s = signalState.get(signal);
    if (s.aborted) return;
    s.aborted = true;
    s.reason = reason === undefined ? abortReason() : reason;
    const algorithms = s.algorithms;
    s.algorithms = [];
    for (const algorithm of algorithms) algorithm();
    EventTarget.prototype.dispatchEvent.call(signal, new Event('abort'));
  };

  class AbortController {
    constructor() {
      Object.defineProperty(this, '__signal', { value: createSignal(), enumerable: false });
    }
    get signal() { return this.__signal; }
    abort(reason) { abortSignal(this.__signal, reason); }
  }
  tag(AbortController, 'AbortController');

  if (typeof g.AbortController !== 'function' || typeof g.AbortSignal !== 'function') {
    Object.defineProperty(g, 'AbortSignal', { value: AbortSignal, writable: true, configurable: true, enumerable: false });
    Object.defineProperty(g, 'AbortController', { value: AbortController, writable: true, configurable: true, enumerable: false });
  }

  install('queueMicrotask', function queueMicrotask(callback) {
    if (typeof callback !== 'function') throw new TypeError("Failed to execute 'queueMicrotask': parameter 1 is not of type 'Function'.");
    Promise.resolve().then(() => callback());
  });
})();
`
}
