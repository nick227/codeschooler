/**
 * Browsers and Node provide `structuredClone`; the QuickJS authority does not.
 * This prelude defines a faithful subset for the data learners clone (plain
 * objects, arrays, Date, RegExp, Map, Set, primitives, circular references) so
 * code that passes in the browser is judged the same way on the server.
 * Like the platform version it throws on functions and symbols.
 */
export function structuredClonePrelude(): string {
  return String.raw`if (typeof globalThis.structuredClone !== 'function') {
  globalThis.structuredClone = function structuredClone(value) {
    const seen = new Map();
    const fail = (what) => { const e = new Error(what + ' could not be cloned.'); e.name = 'DataCloneError'; throw e; };
    const clone = (v) => {
      if (typeof v === 'function') fail('Function');
      if (typeof v === 'symbol') fail('Symbol');
      if (v === null || typeof v !== 'object') return v;
      if (seen.has(v)) return seen.get(v);
      let out;
      if (v instanceof Date) { out = new Date(v.getTime()); seen.set(v, out); return out; }
      if (v instanceof RegExp) { out = new RegExp(v.source, v.flags); seen.set(v, out); return out; }
      if (v instanceof Map) { out = new Map(); seen.set(v, out); v.forEach((val, key) => out.set(clone(key), clone(val))); return out; }
      if (v instanceof Set) { out = new Set(); seen.set(v, out); v.forEach((val) => out.add(clone(val))); return out; }
      if (Array.isArray(v)) { out = new Array(v.length); seen.set(v, out); for (let i = 0; i < v.length; i++) if (i in v) out[i] = clone(v[i]); return out; }
      if (v instanceof Error) { out = new Error(v.message); out.name = v.name; seen.set(v, out); return out; }
      out = {}; seen.set(v, out);
      for (const key of Object.keys(v)) out[key] = clone(v[key]);
      return out;
    };
    return clone(value);
  };
}
`
}
