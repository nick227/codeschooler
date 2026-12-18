/**
 * Parity corpus for cancellation and events. Every case is a program whose
 * `log` must match `expected` exactly in every host that judges learner code:
 *
 * - Node's native implementation (browser-side Judgment tests run there),
 * - the QuickJS authority with `abortControllerPrelude()`,
 * - a real browser Worker and DOM sandbox (`apps/web/e2e/abort-parity.spec.ts`),
 * - for `dom` cases, the shared minimal DOM in Node and QuickJS.
 *
 * Cases log names and values, never platform error messages, which differ
 * between browsers. Add a case here before relying on a new behaviour in
 * curriculum content.
 */
export type AbortParityEnvironment = 'worker' | 'dom'
/** `dom: true` cases use `document` and run only where Judgment has one (the DOM sandbox and the QuickJS minimal DOM). */
export type AbortParityCase = { name: string; label: string; body: string; expected: unknown[]; dom?: true }

export const ABORT_PARITY_CASES: AbortParityCase[] = [
  {
    name: 'abortBasics',
    label: 'abort() sets aborted and an AbortError reason',
    body: String.raw`
      const controller = new AbortController();
      const { signal } = controller;
      log.push(signal.aborted, signal.reason === undefined);
      controller.abort();
      log.push(signal.aborted, signal.reason.name, signal.reason instanceof DOMException, signal.reason instanceof Error, signal.reason.code);`,
    expected: [false, true, true, 'AbortError', true, true, 20],
  },
  {
    name: 'abortEventOnce',
    label: 'abort fires once, in registration order, including onabort',
    body: String.raw`
      const controller = new AbortController();
      const signal = controller.signal;
      signal.addEventListener("abort", (event) => log.push("listener:" + event.type + ":" + (event.target === signal)));
      signal.onabort = () => log.push("onabort");
      signal.addEventListener("abort", function () { log.push("this:" + (this === signal)); });
      controller.abort();
      controller.abort("again");
      log.push(signal.reason.name);`,
    expected: ['listener:abort:true', 'onabort', 'this:true', 'AbortError'],
  },
  {
    name: 'customReason',
    label: 'a custom reason is kept and thrown by throwIfAborted',
    body: String.raw`
      const controller = new AbortController();
      controller.signal.throwIfAborted();
      log.push("not thrown");
      controller.abort("user left");
      log.push(controller.signal.reason);
      try {
        controller.signal.throwIfAborted();
      } catch (error) {
        log.push("thrown:" + error);
      }`,
    expected: ['not thrown', 'user left', 'thrown:user left'],
  },
  {
    name: 'staticAbort',
    label: 'AbortSignal.abort() returns an already aborted signal',
    body: String.raw`
      const signal = AbortSignal.abort();
      log.push(signal.aborted, signal.reason.name);
      const custom = AbortSignal.abort(new Error("stop"));
      log.push(custom.reason.message, Object.prototype.toString.call(custom));`,
    expected: [true, 'AbortError', 'stop', '[object AbortSignal]'],
  },
  {
    name: 'illegalConstructor',
    label: 'AbortSignal cannot be constructed directly',
    body: String.raw`
      try {
        new AbortSignal();
        log.push("constructed");
      } catch (error) {
        log.push(error.name);
      }
      log.push(typeof AbortController, typeof new AbortController().signal.addEventListener);`,
    expected: ['TypeError', 'function', 'function'],
  },
  {
    name: 'listenerOptions',
    label: 'once, duplicate listeners, handleEvent objects and removal',
    body: String.raw`
      const target = new EventTarget();
      const seen = (label) => () => log.push(label);
      target.addEventListener("ping", seen("once"), { once: true });
      const repeated = seen("dup");
      target.addEventListener("ping", repeated);
      target.addEventListener("ping", repeated);
      const handler = { handleEvent(event) { log.push("object:" + event.type + ":" + (this === handler)); } };
      target.addEventListener("ping", handler);
      target.dispatchEvent(new Event("ping"));
      target.removeEventListener("ping", repeated);
      target.dispatchEvent(new Event("ping"));`,
    expected: ['once', 'dup', 'object:ping:true', 'object:ping:true'],
  },
  {
    name: 'signalRemovesListeners',
    label: 'one abort removes every listener registered with its signal',
    body: String.raw`
      const target = new EventTarget();
      const controller = new AbortController();
      target.addEventListener("tick", () => log.push("a"), { signal: controller.signal });
      target.addEventListener("tick", () => log.push("b"), { signal: controller.signal });
      target.addEventListener("tick", () => log.push("kept"));
      target.dispatchEvent(new Event("tick"));
      controller.abort();
      target.dispatchEvent(new Event("tick"));
      target.addEventListener("tick", () => log.push("late"), { signal: controller.signal });
      target.dispatchEvent(new Event("tick"));`,
    expected: ['a', 'b', 'kept', 'kept', 'kept'],
  },
  {
    name: 'dispatchResults',
    label: 'dispatchEvent reports preventDefault and resets currentTarget',
    body: String.raw`
      const target = new EventTarget();
      target.addEventListener("save", (event) => event.preventDefault());
      const cancelable = new Event("save", { cancelable: true });
      const plain = new Event("save");
      log.push(target.dispatchEvent(cancelable), cancelable.defaultPrevented, target.dispatchEvent(plain), plain.defaultPrevented);
      log.push(cancelable.target === target, cancelable.currentTarget, cancelable.eventPhase);`,
    expected: [false, true, true, false, true, null, 0],
  },
  {
    name: 'stopImmediate',
    label: 'stopImmediatePropagation skips later listeners',
    body: String.raw`
      const target = new EventTarget();
      target.addEventListener("go", (event) => { log.push(1); event.stopImmediatePropagation(); });
      target.addEventListener("go", () => log.push(2));
      target.dispatchEvent(new Event("go"));`,
    expected: [1],
  },
  {
    name: 'customEvent',
    label: 'CustomEvent carries detail',
    body: String.raw`
      const target = new EventTarget();
      target.addEventListener("price", (event) => log.push(event.detail.symbol, event.detail.value, event instanceof Event));
      target.dispatchEvent(new CustomEvent("price", { detail: { symbol: "ACME", value: 42 } }));
      log.push(new CustomEvent("empty").detail);`,
    expected: ['ACME', 42, true, null],
  },
  {
    name: 'subclassTarget',
    label: 'a class extending EventTarget notifies until its signal aborts',
    body: String.raw`
      class Store extends EventTarget {
        #value = 0;
        set(value) {
          this.#value = value;
          this.dispatchEvent(new CustomEvent("change", { detail: this.#value }));
        }
      }
      const store = new Store();
      const controller = new AbortController();
      store.addEventListener("change", (event) => log.push(event.detail), { signal: controller.signal });
      store.set(1);
      controller.abort();
      store.set(2);
      log.push(store instanceof EventTarget);`,
    expected: [1, true],
  },
  {
    name: 'anySignal',
    label: 'AbortSignal.any follows the first source to abort',
    body: String.raw`
      const a = new AbortController();
      const b = new AbortController();
      const both = AbortSignal.any([a.signal, b.signal]);
      both.addEventListener("abort", () => log.push("any aborted"));
      b.abort("from b");
      log.push(both.aborted, both.reason, a.signal.aborted);
      const early = AbortSignal.any([AbortSignal.abort("first"), new AbortController().signal]);
      log.push(early.aborted, early.reason);`,
    expected: ['any aborted', true, 'from b', false, true, 'first'],
  },
  {
    name: 'latestRequestWins',
    label: 'a newer request aborts the one in flight',
    body: String.raw`
      const pending = [];
      const fakeFetch = (query, { signal }) => new Promise((resolve, reject) => {
        signal.addEventListener("abort", () => reject(signal.reason), { once: true });
        pending.push(() => resolve("results for " + query));
      });
      let controller = null;
      const search = async (query) => {
        controller?.abort();
        controller = new AbortController();
        try {
          log.push(await fakeFetch(query, { signal: controller.signal }));
        } catch (error) {
          log.push("cancelled " + query + ": " + error.name);
        }
      };
      const first = search("ca");
      const second = search("cat");
      pending[1]();
      pending[0]();
      await Promise.all([first, second]);`,
    expected: ['cancelled ca: AbortError', 'results for cat'],
  },
  {
    name: 'microtaskOrder',
    label: 'queueMicrotask runs before later promise callbacks',
    body: String.raw`
      queueMicrotask(() => log.push("microtask"));
      Promise.resolve().then(() => log.push("promise"));
      log.push("sync");
      await null;
      await null;`,
    expected: ['sync', 'microtask', 'promise'],
  },
  {
    name: 'domSignalListeners',
    label: 'DOM listeners registered with a signal are removed when it aborts',
    dom: true,
    body: String.raw`
      const button = document.createElement("button");
      const controller = new AbortController();
      button.addEventListener("click", () => log.push("a"), { signal: controller.signal });
      button.addEventListener("click", () => log.push("kept"));
      document.addEventListener("parity-refresh", () => log.push("doc"), { signal: controller.signal });
      button.click();
      document.dispatchEvent(new Event("parity-refresh"));
      controller.abort();
      button.click();
      document.dispatchEvent(new Event("parity-refresh"));
      button.addEventListener("click", () => log.push("late"), { signal: controller.signal });
      button.click();`,
    expected: ['a', 'kept', 'doc', 'kept', 'kept'],
  },
  {
    name: 'domComponentDispose',
    label: 'a component removes its delegated DOM listeners with one abort',
    dom: true,
    body: String.raw`
      class Panel {
        #controller = new AbortController();
        constructor(root) {
          const { signal } = this.#controller;
          root.addEventListener("click", (event) => log.push("click:" + event.target.localName), { signal });
          root.addEventListener("input", () => log.push("input"), { signal, once: true });
        }
        dispose() { this.#controller.abort(); }
      }
      const root = document.createElement("div");
      const button = document.createElement("button");
      root.append(button);
      const panel = new Panel(root);
      button.click();
      panel.dispose();
      panel.dispose();
      button.click();
      root.dispatchEvent(new Event("input"));
      log.push("disposed");`,
    expected: ['click:button', 'disposed'],
  },
]

/** The function each case is wrapped in. */
export const abortParityFunctionName = (item: AbortParityCase) => `parity_${item.name}`

/** The cases that run in one Judgment environment. */
export function abortParityCases(environment: AbortParityEnvironment = 'worker'): AbortParityCase[] {
  return ABORT_PARITY_CASES.filter((item) => environment === 'dom' || !item.dom)
}

/** One program defining every case as an async function that returns its log. */
export function abortParitySource(environment: AbortParityEnvironment = 'worker'): string {
  return abortParityCases(environment).map((item) =>
    `async function ${abortParityFunctionName(item)}() {\n  const log = [];${item.body}\n  return log;\n}\n`).join('\n')
}

/** `functionReturns` checks expecting each case's log, for Judgment in any host. */
export function abortParityChecks(environment: AbortParityEnvironment = 'worker') {
  return abortParityCases(environment).map((item) => ({
    type: 'functionReturns' as const,
    label: item.label,
    name: abortParityFunctionName(item),
    args: [] as never[],
    value: item.expected as never,
  }))
}
