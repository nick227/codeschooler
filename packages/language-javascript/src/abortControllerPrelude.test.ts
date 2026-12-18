import { describe, expect, it } from 'vitest'
import vm from 'node:vm'
import { abortControllerPrelude } from './abortControllerPrelude'
import { ABORT_PARITY_CASES, abortParityFunctionName, abortParitySource } from './abortParityCorpus'
import { installMinimalDom, minimalDomPrelude } from './minimalDom'

const AsyncFunction = Object.getPrototypeOf(async () => {}).constructor as new (body: string) => () => Promise<unknown>
/** Normalizes values from another realm so toEqual compares plain data. */
const plain = (value: unknown) => JSON.parse(JSON.stringify(value)) as unknown

/** A fresh realm with only ECMAScript built-ins: no AbortController, EventTarget, DOMException or queueMicrotask. */
const runInBareRealm = (source: string, globals: Record<string, unknown> = {}) => vm.runInNewContext(source, { ...globals })

describe('abort parity corpus', () => {
  it('a bare realm really lacks the platform APIs the prelude provides', () => {
    expect(runInBareRealm('[typeof AbortController, typeof EventTarget, typeof DOMException, typeof queueMicrotask, typeof CustomEvent]'))
      .toEqual(['undefined', 'undefined', 'undefined', 'undefined', 'undefined'])
  })

  for (const item of ABORT_PARITY_CASES) {
    const call = `${abortParityFunctionName(item)}()`
    it(`${item.name}: Node's native implementation matches the expected log`, async () => {
      // DOM cases get the shared minimal document; the signal stays native.
      const restore = item.dom ? installMinimalDom() : () => {}
      try {
        const run = new AsyncFunction(`${abortParitySource(item.dom ? 'dom' : 'worker')}\nreturn await ${call};`)
        expect(plain(await run())).toEqual(item.expected)
      } finally {
        restore()
      }
    })
    if (!item.dom) {
      it(`${item.name}: the prelude in a bare realm matches the expected log`, async () => {
        const result = await (runInBareRealm(`${abortControllerPrelude()}${abortParitySource()}\n${call}`) as Promise<unknown>)
        expect(plain(result)).toEqual(item.expected)
      })
    }
    it(`${item.name}: the prelude after the minimal DOM matches the expected log`, async () => {
      const result = await (runInBareRealm(`${minimalDomPrelude()}${abortControllerPrelude()}${abortParitySource('dom')}\n${call}`) as Promise<unknown>)
      expect(plain(result)).toEqual(item.expected)
    })
  }
})

describe('abortControllerPrelude', () => {
  it('never replaces a platform implementation', () => {
    const before = [globalThis.AbortController, globalThis.AbortSignal, globalThis.EventTarget, globalThis.Event, globalThis.DOMException, globalThis.queueMicrotask]
    new Function(abortControllerPrelude())()
    expect([globalThis.AbortController, globalThis.AbortSignal, globalThis.EventTarget, globalThis.Event, globalThis.DOMException, globalThis.queueMicrotask]).toEqual(before)
  })

  it('installs globals as non-enumerable, like the platform', () => {
    expect(runInBareRealm(`${abortControllerPrelude()}Object.keys(globalThis).filter((k) => /Abort|Event|DOMException|queueMicrotask/.test(k)).length`)).toBe(0)
  })

  it('keeps the minimal DOM Event and dispatches it through EventTarget', () => {
    const result = runInBareRealm(`${minimalDomPrelude()}${abortControllerPrelude()}
      const target = new EventTarget();
      const seen = [];
      target.addEventListener('x', (event) => seen.push(event.target === target, event.type));
      seen.push(target.dispatchEvent(new Event('x')), Event === document.__Event);
      seen`)
    expect(plain(result)).toEqual([true, 'x', true, true])
  })

  it('AbortSignal.timeout aborts with a TimeoutError when timers exist', () => {
    const scheduled: Array<() => void> = []
    const result = runInBareRealm(`${abortControllerPrelude()}
      const signal = AbortSignal.timeout(50);
      const before = signal.aborted;
      __fire();
      [before, signal.aborted, signal.reason.name, signal.reason.code]`, {
      setTimeout: (callback: () => void) => { scheduled.push(callback); return 1 },
      __fire: () => scheduled.forEach((callback) => callback()),
    })
    expect(plain(result)).toEqual([false, true, 'TimeoutError', 23])
  })

  it('AbortSignal.timeout throws a TypeError when the runtime has no timers', () => {
    expect(runInBareRealm(`${abortControllerPrelude()}try { AbortSignal.timeout(5); 'created' } catch (error) { error.name }`)).toBe('TypeError')
  })

  it('a throwing listener does not stop later listeners', () => {
    const result = runInBareRealm(`${abortControllerPrelude()}
      const target = new EventTarget();
      const seen = [];
      target.addEventListener('x', () => { throw new Error('boom') });
      target.addEventListener('x', () => seen.push('after'));
      target.dispatchEvent(new Event('x'));
      seen`)
    expect(plain(result)).toEqual(['after'])
  })

  it('rejects a signal option that is not an AbortSignal', () => {
    expect(runInBareRealm(`${abortControllerPrelude()}try { new EventTarget().addEventListener('x', () => {}, { signal: {} }); 'added' } catch (error) { error.name }`)).toBe('TypeError')
  })
})
