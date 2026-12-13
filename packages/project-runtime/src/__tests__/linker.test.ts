import { describe, expect, it } from 'vitest'
import { linkProjectModules, mapLinkedLine, ModuleResolutionError } from '../linker'
import { VirtualFileSystem } from '../vfs'

function run(source: string, expression: string): unknown {
  return new Function(`${source}; return ${expression};`)()
}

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
    expect(run(linked.source, 'run()')).toBe(5)
    expect(linked.modulePaths).toEqual(['/js/calc.js', '/js/main.js'])
  })

  it('supports default, namespace, aliased and destructured exports', () => {
    const vfs = new VirtualFileSystem([
      { path: '/js/a.js', content: 'const base = 10;\nfunction twice(n) { return n * 2 }\nexport { twice as double, base };\nexport default (n) => n + base;\nexport const { left, right: [first] } = { left: 1, right: [2] };\n' },
      { path: '/js/main.js', content: "import addBase, { double } from './a.js';\nimport * as all from './a.js';\nexport function total() { return addBase(1) + double(2) + all.base + all.left + all.first; }\n" },
    ])
    expect(run(linkProjectModules(vfs, '/js/main.js').source, 'total()')).toBe(11 + 4 + 10 + 1 + 2)
  })

  it('rejects bare npm specifiers and unknown built-ins', () => {
    expect(() => linkProjectModules(new VirtualFileSystem([{ path: '/js/main.js', content: `import _ from 'lodash';\n` }]), '/js/main.js')).toThrow(ModuleResolutionError)
    expect(() => linkProjectModules(new VirtualFileSystem([{ path: '/js/main.js', content: `import x from 'virtual:fs';\n` }]), '/js/main.js')).toThrow(/Unknown built-in/)
  })

  it('reports missing modules and syntax errors with the file path', () => {
    expect(() => linkProjectModules(new VirtualFileSystem([{ path: '/js/main.js', content: `import { x } from './missing.js';\n` }]), '/js/main.js')).toThrow(/Cannot resolve module \/js\/missing.js/)
    expect(() => linkProjectModules(new VirtualFileSystem([{ path: '/js/main.js', content: 'export function (' }]), '/js/main.js')).toThrow(/Syntax error in \/js\/main.js/)
  })

  it('annotates load-time errors with the module path and keeps source lines aligned', () => {
    const vfs = new VirtualFileSystem([
      { path: '/js/broken.js', content: "import {\n  a\n} from './a.js';\nexport const value = a.missing.deep;\n" },
      { path: '/js/a.js', content: 'export const a = {};\n' },
      { path: '/js/main.js', content: "import { value } from './broken.js';\nexport const out = value;\n" },
    ])
    const linked = linkProjectModules(vfs, '/js/main.js')
    expect(() => run(linked.source, 'out')).toThrow(/while loading \/js\/broken.js/)
    const lines = linked.source.split('\n')
    const broken = linked.lineMap.find((entry) => entry.path === '/js/broken.js')!
    expect(lines[broken.startLine - 1 + 3]).toContain('a.missing.deep')
    expect(mapLinkedLine(linked.lineMap, broken.startLine + 3)).toEqual({ path: '/js/broken.js', line: 4 })
  })

  it('enforces the simulated client/server boundary', () => {
    const files = [
      { path: '/server/app.js', content: "import { createServer } from 'virtual:server';\nexport const app = createServer();\n" },
      { path: '/js/main.js', content: "import { app } from '../server/app.js';\n" },
    ]
    expect(() => linkProjectModules(new VirtualFileSystem(files), '/js/main.js', { virtualApi: true })).toThrow(/Client files cannot import server files/)
    const clientBuiltin = [{ path: '/js/main.js', content: "import { createServer } from 'virtual:server';\n" }]
    expect(() => linkProjectModules(new VirtualFileSystem(clientBuiltin), '/js/main.js', { virtualApi: true })).toThrow(/Client code cannot import virtual:server/)
    expect(() => linkProjectModules(new VirtualFileSystem(files.slice(0, 1)), '/server/app.js')).toThrow(/no simulated server/)
  })
})

describe('JSON modules', () => {
  it('imports JSON as a default export and reports invalid JSON with its path', async () => {
    const { linkProjectModules: link } = await import('../linker')
    const { VirtualFileSystem: Vfs } = await import('../vfs')
    const ok = link(new Vfs([
      { path: '/js/main.js', content: "import schema from '../data/form.json';\nexport const count = schema.fields.length;" },
      { path: '/data/form.json', content: '{\n  "fields": [{ "name": "email" }]\n}\n' },
    ]), '/js/main.js', { exposeEntryExports: true })
    const scope: Record<string, unknown> = {}
    new Function('globalThis', ok.source)(scope)
    expect(scope.count).toBe(1)
    expect(() => link(new Vfs([
      { path: '/js/main.js', content: "import schema from '../data/form.json';" },
      { path: '/data/form.json', content: '{ "fields": [ }' },
    ]), '/js/main.js')).toThrow(/Invalid JSON in \/data\/form\.json/)
  })
})
