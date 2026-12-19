import { describe, expect, it } from 'vitest'
import { TYPE_TESTS_PATH, transpilePreservingLines } from '../index'
import { nodeTypeScriptProjectCompiler } from '../node'

const compileProject = nodeTypeScriptProjectCompiler()

describe('transpilePreservingLines', () => {
  it('keeps each statement on its TypeScript line', () => {
    const source = [
      "import type { Ticket } from './types.js'",
      "import { label } from './format.js'",
      '',
      'interface Box {',
      '  value: number',
      '}',
      '',
      'export class Store<T> {',
      '  #items: T[] = []',
      '  constructor(private readonly name: string) {}',
      '  add(item: T): void {',
      '    const text = `one',
      'two ${this.name}`',
      '    this.#items.push(item)',
      '  }',
      '}',
      '',
      'export function fail(ticket: Ticket): never {',
      '  throw new Error(label(ticket))',
      '}',
    ].join('\n')
    const js = transpilePreservingLines(source).split('\n')
    expect(js[0]).toBe('')
    expect(js[1]).toContain("import { label } from './format.js'")
    expect(js[3]).toBe('')
    expect(js[9]).toContain('this.name = name')
    expect(js[10]).toContain('add(item) {')
    expect(js[11]).toContain('const text = `one')
    expect(js[12]).toBe('two ${this.name}`;')
    expect(js[13]).toContain('this.#items.push(item)')
    expect(js[18]).toContain('throw new Error(label(ticket))')
  })

  it('runs the same as the compiler output', () => {
    const source = 'enum Level { Low = 1, High = 3 }\nconst levels: Level[] = [Level.High]\nexport const total = levels.reduce((sum: number, level) => sum + level, 0)\n'
    const js = transpilePreservingLines(source).replace('export const', 'const')
    expect(new Function(`${js}; return total`)()).toBe(3)
  })
})

describe('compileProject', () => {
  const files = [
    { path: '/js/types.ts', content: "export type Status = 'open' | 'resolved'\nexport interface Ticket { id: string; status: Status }\n" },
    { path: '/js/store.ts', content: "import type { Ticket } from './types.js'\nexport function open(tickets: Ticket[]): Ticket[] {\n  return tickets.filter((ticket) => ticket.status === 'open')\n}\n" },
    { path: '/js/main.ts', content: "import { open } from './store.js'\nimport { SEED } from '../shared/seed.js'\nexport const count: number = open([]).length + SEED.length\n" },
    { path: '/shared/seed.js', content: "export const SEED = [{ id: 'T-1' }]\n" },
    { path: '/server/app.js', content: "import { createServer } from 'virtual:server'\nexport const app = createServer()\n" },
    { path: '/__checks__/app.js', content: "import { open } from '../js/store.js'\nexport const probe = () => open(42)\n" },
  ]

  it('checks files together, resolving ./store.js to store.ts and reading JavaScript for its types', () => {
    const result = compileProject(files)
    expect(result.diagnostics).toEqual([])
    expect(result.files.map((file) => file.path)).toEqual(['/js/types.ts', '/js/store.ts', '/js/main.ts'])
    expect(result.files.find((file) => file.path === '/js/store.ts')!.js.split('\n')[1]).toContain('export function open(tickets)')
  })

  it('reports errors with the file they are in, and never in provided JavaScript or checks', () => {
    const broken = files.map((file) => (file.path === '/js/main.ts' ? { ...file, content: "import { open } from './store.js'\nexport const wrong: string = open([]).length\n" } : file))
    const [diagnostic, ...rest] = compileProject(broken).diagnostics
    expect(rest).toEqual([])
    expect(diagnostic).toMatchObject({ path: '/js/main.ts', line: 2, inTypeTests: false })
  })

  it('reports a missing module', () => {
    const missing = [...files, { path: '/js/extra.ts', content: "import { nothing } from './nowhere.js'\nexport const value = nothing\n" }]
    expect(compileProject(missing).diagnostics[0]).toMatchObject({ path: '/js/extra.ts', code: 2307 })
  })

  it('checks type tests that import learner modules by absolute path', () => {
    const typeTests = "import { open } from '/js/store.js'\n// @ts-expect-error tickets must be an array\nopen('nope')\n"
    expect(compileProject(files, { typeTests }).diagnostics).toEqual([])
    const loose = files.map((file) => (file.path === '/js/store.ts' ? { ...file, content: 'export function open(tickets: any): any[] {\n  return tickets\n}\n' } : file))
    const [diagnostic] = compileProject(loose, { typeTests }).diagnostics
    expect(diagnostic).toMatchObject({ path: TYPE_TESTS_PATH, code: 2578, inTypeTests: true })
  })

  it('types the built-in server module', () => {
    const server = [{ path: '/server/app.ts', content: "import { createServer } from 'virtual:server'\nexport const app = createServer()\napp.get('/api', (req, res) => res.json({ q: req.query.q }))\napp.get(42)\n" }]
    const [diagnostic, ...rest] = compileProject(server).diagnostics
    expect(rest).toEqual([])
    expect(diagnostic).toMatchObject({ path: '/server/app.ts', line: 4 })
  })

  it('requires each file to compile on its own', () => {
    const reexport = [...files, { path: '/js/index.ts', content: "export { Ticket } from './types.js'\n" }]
    expect(compileProject(reexport).diagnostics[0]).toMatchObject({ path: '/js/index.ts', code: 1205 })
  })
})
