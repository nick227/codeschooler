import { describe, expect, it } from 'vitest'
import { buildProgram, buildSyncProgram } from '../sandboxWrap'
import type { ProbeResult } from '../types'
import { formatSnapshot, snapshotValue } from '../snapshot'

interface WrapResult {
  logs: string[]
  probes: Record<string, ProbeResult>
  outputTruncated: boolean
  runtimeError?: string
}

async function runAsync(source: string, probes: string[] = [], maxOutputBytes = 1024): Promise<WrapResult> {
  const compiled = new Function(buildProgram(source, probes, { maxOutputBytes })) as () => Promise<WrapResult>
  return compiled()
}

function runSync(source: string, probes: string[] = [], maxOutputBytes = 1024): WrapResult {
  const program = buildSyncProgram(source, probes, { maxOutputBytes, localPrefix: '__ct_test_' })
  const compiled = new Function(program) as () => WrapResult
  return compiled()
}

describe('sandbox wrap parity', () => {
  it('shares UTF-8 partial truncation between async and sync hosts', async () => {
    const asyncResult = await runAsync('console.log("éééé")', [], 5)
    const syncResult = runSync('console.log("éééé")', [], 5)
    expect(asyncResult).toEqual(syncResult)
    expect(syncResult.logs).toEqual(['éé'])
    expect(syncResult.outputTruncated).toBe(true)
  })

  it('captures per-probe logs without contaminating learner logs on both hosts', async () => {
    const source = 'function answer() { console.log("probe noise"); return 42 }'
    const asyncResult = await runAsync(source, ['answer()'])
    const syncResult = runSync(source, ['answer()'])
    expect(asyncResult.logs).toEqual([])
    expect(syncResult.logs).toEqual([])
    const expected = {
      ok: true,
      value: 42,
      snapshot: { kind: 'number', value: 42 },
      logs: ['probe noise'],
    }
    expect(asyncResult.probes['answer()']).toEqual(expected)
    expect(syncResult.probes['answer()']).toEqual(expected)
  })

  it('keeps nonce-prefixed sync locals from colliding with learner bindings', () => {
    const result = runSync('const logs = "learner"; console.log(logs)', [])
    expect(result.logs).toEqual(['learner'])
    expect(result.runtimeError).toBeUndefined()
  })

  it('preserves JS value distinctions and bounds circular/large values identically across async and sync hosts', async () => {
    const source = `
      const undef = undefined;
      const nul = null;
      const nanVal = NaN;
      const infVal = Infinity;
      const negInf = -Infinity;
      const negZero = -0;
      const strNum = "2";
      const big = 9007199254740993n;
      const sym = Symbol("id");
      function fnNamed() {}
      const d = new Date("2026-01-02T03:04:05.000Z");
      const re = /abc/gi;
      const m = new Map([["k", 1]]);
      const s = new Set([1, 2]);
      const cyc = { name: "root" };
      cyc.self = cyc;
      const bigArr = Array.from({ length: 40 }, (_, i) => i);
      function boom() { console.log("inside boom"); throw new TypeError("bad input"); }
    `
    const probes = [
      'undef', 'nul', 'nanVal', 'infVal', 'negInf', 'negZero',
      'strNum', 'big', 'sym', 'fnNamed', 'd', 're', 'm', 's', 'cyc', 'bigArr', 'boom()',
    ]
    const asyncResult = await runAsync(source, probes, 4096)
    const syncResult = runSync(source, probes, 4096)

    expect(asyncResult).toEqual(syncResult)
    expect(asyncResult.probes.undef?.snapshot).toEqual({ kind: 'undefined' })
    expect(asyncResult.probes.nul?.snapshot).toEqual({ kind: 'null' })
    expect(asyncResult.probes.nanVal?.snapshot).toEqual({ kind: 'number', value: 0, special: 'NaN' })
    expect(asyncResult.probes.infVal?.snapshot).toEqual({ kind: 'number', value: 0, special: 'Infinity' })
    expect(asyncResult.probes.negInf?.snapshot).toEqual({ kind: 'number', value: 0, special: '-Infinity' })
    expect(asyncResult.probes.negZero?.snapshot).toEqual({ kind: 'number', value: 0, special: '-0' })
    expect(asyncResult.probes.strNum?.snapshot).toEqual({ kind: 'string', value: '2' })
    expect(asyncResult.probes.big?.snapshot).toEqual({ kind: 'bigint', text: '9007199254740993' })
    expect(asyncResult.probes.sym?.snapshot).toEqual({ kind: 'symbol', description: 'id' })
    expect(asyncResult.probes.fnNamed?.snapshot).toEqual({ kind: 'function', name: 'fnNamed' })
    expect(asyncResult.probes.d?.snapshot).toEqual({ kind: 'date', iso: '2026-01-02T03:04:05.000Z' })
    expect(asyncResult.probes.re?.snapshot).toEqual({ kind: 'regexp', source: 'abc', flags: 'gi' })
    expect(asyncResult.probes.m?.snapshot).toEqual({ kind: 'map', size: 1, entries: [[{ kind: 'string', value: 'k' }, { kind: 'number', value: 1 }]] })
    expect(asyncResult.probes.s?.snapshot).toEqual({ kind: 'set', size: 2, items: [{ kind: 'number', value: 1 }, { kind: 'number', value: 2 }] })
    expect(asyncResult.probes.cyc?.snapshot).toEqual({
      kind: 'object',
      keysCount: 2,
      entries: [['name', { kind: 'string', value: 'root' }], ['self', { kind: 'circular' }]],
    })
    expect(asyncResult.probes.bigArr?.snapshot).toMatchObject({ kind: 'array', length: 40, truncated: true })
    expect(asyncResult.probes['boom()']).toEqual({
      ok: false,
      error: 'bad input',
      errorName: 'TypeError',
      logs: ['inside boom'],
    })
    expect(asyncResult.logs).toEqual([])
    expect(formatSnapshot(snapshotValue({ a: 1, b: undefined }))).toBe('{ a: 1, b: undefined }')
  })
})
