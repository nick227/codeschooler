import { describe, expect, it } from 'vitest'
import vm from 'node:vm'
import { structuredClonePrelude } from './structuredClonePrelude'

const run = (code: string) => vm.runInNewContext(`${structuredClonePrelude()}${code}`, {})

describe('structuredClonePrelude', () => {
  it('deep-copies nested data, Dates, Maps, Sets and cycles', () => {
    const r = run(`
      const a = { n: 1, list: [1, { x: 2 }], when: new Date(5), m: new Map([['k', { v: 1 }]]), s: new Set([1]) };
      a.self = a;
      const b = structuredClone(a);
      b.list[1].x = 9; b.m.get('k').v = 9;
      ({ x: a.list[1].x, v: a.m.get('k').v, cycle: b.self === b, date: b.when.getTime(), set: b.s.has(1), distinct: a !== b })
    `)
    expect({ ...r }).toEqual({ x: 2, v: 1, cycle: true, date: 5, set: true, distinct: true })
  })
  it('throws DataCloneError on functions', () => {
    expect(run(`try { structuredClone({ f() {} }); 'no' } catch (e) { e.name }`)).toBe('DataCloneError')
  })
})
