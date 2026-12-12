import { describe, expect, it } from 'vitest'
import { linkProjectModules, ModuleResolutionError } from '../linker'
import { VirtualFileSystem } from '../vfs'

describe('linkProjectModules', () => {
  it('links relative named imports and exposes exports on globalThis', () => {
    const vfs = new VirtualFileSystem([
      { path: '/js/calc.js', content: 'export function add(a, b) { return a + b }\n' },
      {
        path: '/js/main.js',
        content: `import { add } from './calc.js';\nexport function run() { return add(2, 3); }\n`,
      },
    ])
    const linked = linkProjectModules(vfs, '/js/main.js')
    const fn = new Function(`${linked.source}; return run();`)
    expect(fn()).toBe(5)
    expect(linked.modulePaths).toEqual(['/js/calc.js', '/js/main.js'])
  })

  it('rejects bare npm specifiers', () => {
    const vfs = new VirtualFileSystem([
      { path: '/js/main.js', content: `import _ from 'lodash';\n` },
    ])
    expect(() => linkProjectModules(vfs, '/js/main.js')).toThrow(ModuleResolutionError)
  })

  it('reports missing modules clearly', () => {
    const vfs = new VirtualFileSystem([
      { path: '/js/main.js', content: `import { x } from './missing.js';\n` },
    ])
    expect(() => linkProjectModules(vfs, '/js/main.js')).toThrow(/Cannot resolve module/)
  })
})
