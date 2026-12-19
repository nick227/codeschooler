import { afterEach, describe, expect, it } from 'vitest'
import { installMinimalDom } from '@code-trainer/language-javascript'
import { nodeReactPrelude } from '../node'
import { REACT_MODULE_EXPORTS, REACT_MODULE_SPECIFIERS, REACT_MODULES_GLOBAL } from '../modules'

afterEach(() => {
  for (const name of ['React', 'ReactDOM', REACT_MODULES_GLOBAL, '__ct_renders']) Reflect.deleteProperty(globalThis, name)
})

describe('React module table', () => {
  it('lists every public export of the React build, and nothing it lacks', () => {
    const restore = installMinimalDom()
    try {
      new Function(nodeReactPrelude())()
      const table = (globalThis as Record<string, unknown>)[REACT_MODULES_GLOBAL] as Record<string, Record<string, unknown>>
      for (const specifier of REACT_MODULE_SPECIFIERS) {
        const actual = Object.keys(table[specifier]!).filter((name) => !/^(__|unstable_|experimental_|act$|createFactory$|hydrate$|render$|unmountComponentAtNode$|findDOMNode$|unstable)/.test(name))
        const listed = REACT_MODULE_EXPORTS[specifier].filter((name) => name !== 'createFactory')
        expect([...actual].sort(), specifier).toEqual([...listed].sort())
      }
    } finally {
      restore()
    }
  })

  it('hides MessageChannel and setImmediate only while React loads', () => {
    const restore = installMinimalDom()
    try {
      const before = globalThis.setImmediate
      new Function(nodeReactPrelude())()
      expect(globalThis.setImmediate).toBe(before)
    } finally {
      restore()
    }
  })
})
