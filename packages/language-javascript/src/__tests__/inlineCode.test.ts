import { describe, expect, it } from 'vitest'
import { findEmbeddedPrograms, isEmbeddedProgram, splitProse } from '../inlineCode'

describe('splitProse', () => {
  it('separates text, inline code and fenced blocks', () => {
    expect(splitProse('Use `map` here:\n```js\nconst a = 1\n```\nDone.')).toEqual([
      { kind: 'text', text: 'Use ' },
      { kind: 'inline', code: 'map' },
      { kind: 'text', text: ' here:\n' },
      { kind: 'fence', code: 'const a = 1', language: 'js' },
      { kind: 'text', text: '\nDone.' },
    ])
  })

  it('keeps a fence without a language and does not treat its backticks as inline code', () => {
    expect(splitProse('```\nlet x = `a`\n```')).toEqual([{ kind: 'fence', code: 'let x = `a`' }])
  })

  it('reads a label after the language, such as a file path', () => {
    expect(splitProse('```js js/calc.js\nexport const a = 1\n```')).toEqual([{ kind: 'fence', code: 'export const a = 1', language: 'js', label: 'js/calc.js' }])
    expect(splitProse('Run ```x()``` now')).toEqual([{ kind: 'text', text: 'Run ' }, { kind: 'fence', code: 'x()' }, { kind: 'text', text: ' now' }])
  })

  it('leaves text without code alone', () => {
    expect(splitProse('Plain words.')).toEqual([{ kind: 'text', text: 'Plain words.' }])
  })

  it('parses double-backtick inline spans containing template literal backticks', () => {
    expect(splitProse('Use `` `Seat ${row}` `` for `"12A"`.')).toEqual([
      { kind: 'text', text: 'Use ' },
      { kind: 'inline', code: '`Seat ${row}`' },
      { kind: 'text', text: ' for ' },
      { kind: 'inline', code: '"12A"' },
      { kind: 'text', text: '.' },
    ])
  })
})

describe('isEmbeddedProgram', () => {
  // The prompts that rendered as one long line before the code field existed.
  const programs = [
    'const user = { name: "Ada" }; console.log(user.name);',
    '(async () => { try { await Promise.reject(new Error("x")); console.log("ok"); } catch { console.log("nope"); } })();',
    'function gate(ok) { if (ok) { return "in"; } else { return "out"; } } console.log(gate(false));',
    'const n = 3; if (n > 5) { console.log("big"); } else { console.log("small"); }',
    'function add(a, b) { return a + b; } console.log(add(2, 3));',
    'let total = 0; for (let i = 1; i <= 3; i++) { total += i; } console.log(total);',
    'const price = 6; const total = price + 2;',
    'let timer; return (...args) => { clearTimeout(timer); timer = setTimeout(() => fn(...args), ms) }',
    "resetButton.addEventListener('click', () => { count = 0; update(); });",
  ]
  it.each(programs)('flags the program %s', (code) => {
    expect(isEmbeddedProgram(code)).toBe(true)
  })

  const expressions = [
    'console.log(7 >= 7)',
    'console.log([1, 2, 3].map((n) => n * 2));',
    'Promise.resolve("hi").then((value) => console.log(value));',
    '{ ok: false, error }',
    '{ phase: "loading", label: "Loading…" }',
    '{ ...state, todos: [...state.todos, { text, done: false }] }',
    'if (!input) return;',
    'if (!user || price <= 0) return 0;',
    'const a = point.a; const b = point.b;',
    '{ city: string }',
    "Nothing; it's dead code",
    'get returns 0; counts[\'b\'] raises KeyError',
    'map',
  ]
  it.each(expressions)('accepts the short expression or term %s', (code) => {
    expect(isEmbeddedProgram(code)).toBe(false)
  })
})

describe('findEmbeddedPrograms', () => {
  it('reports inline programs and ignores fenced blocks', () => {
    const text = 'What does this print? `function add(a, b) { return a + b; } console.log(add(2, 3));` Or:\n```js\nlet a = 1; let b = 2; console.log(a + b)\n```'
    expect(findEmbeddedPrograms(text)).toEqual(['function add(a, b) { return a + b; } console.log(add(2, 3));'])
  })
})
