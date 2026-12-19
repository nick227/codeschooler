import ts from 'typescript'
import { describe, expect, it } from 'vitest'
import { LIB_FILES, ROOT_LIBS, type TypeScriptEnvironment } from '../libFiles'
import { readFileSync } from 'node:fs'
import { createTypeScriptCompiler, MODULE_SYNTAX_CODE, SOURCE_TOO_LONG_CODE, TIME_LIMIT_CODE } from '../compile'
import { nodeTypeScriptCompiler, readNodeLib } from '../node'

const compile = nodeTypeScriptCompiler()
const codes = (source: string, typeTests?: string) => compile(source, { typeTests }).diagnostics.map((d) => d.code)

describe('compile', () => {
  it('emits plain JavaScript and reports no errors for valid code', () => {
    const result = compile('function add(a: number, b: number): number { return a + b }\nconst total: number = add(1, 2)')
    expect(result.diagnostics).toEqual([])
    expect(result.js).toContain('function add(a, b) { return a + b; }')
    expect(result.js).not.toContain(': number')
  })

  it('still emits JavaScript when the code has type errors', () => {
    const result = compile("const total: number = 'ten'\nconsole.log(total)")
    expect(result.diagnostics.map((d) => d.code)).toEqual([2322])
    expect(result.js).toContain("const total = 'ten'")
  })

  it('reports positions and plain-language messages', () => {
    const [diagnostic] = compile("const count = 1\nconst total: number = 'ten'").diagnostics
    expect(diagnostic).toMatchObject({ code: 2322, line: 2, column: 7, inTypeTests: false })
    expect(diagnostic?.learnerMessage).toBe('A value of type string is used where the type number is required.')
  })

  it('translates errors in the type tests too', () => {
    const [diagnostic] = compile('function greet(name: string, greeting: string) { return greeting + name }', { typeTests: "greet('Ada')" }).diagnostics
    expect(diagnostic).toMatchObject({ code: 2554, inTypeTests: true })
    expect(diagnostic?.learnerMessage).toBe('This call passes 1 argument, but the function expects 2.')
  })

  it('explains unknown values, loose keys and names the browser already declares', () => {
    const message = (source: string) => compile(source).diagnostics[0]?.learnerMessage
    expect(message('function f(error: unknown) { return error.message }')).toBe('The type of error is unknown. Check what it is first, for example with typeof or instanceof, before you use it.')
    expect(message('function f<T>(item: T, key: string) { return item[key] }')).toContain('Give the key a type such as keyof')
    expect(message("const name = 'Ada'")).toBe('name is already declared, as a global the browser provides. Choose a different name.')
  })

  it('uses strict mode', () => {
    expect(codes('function greet(name) { return name }')).toEqual([7006])
    expect(codes('function first(items: string[]): string { return items.find((item) => item.length > 0) }')).toEqual([2322])
  })

  it('fails a type test when the learner types accept a call they should reject', () => {
    const loose = 'function formatPrice(cents: any): string { return String(cents) }'
    const strict = 'function formatPrice(cents: number): string { return String(cents) }'
    const tests = "// @ts-expect-error a price must be a number\nformatPrice('12')"
    const [unused] = compile(loose, { typeTests: tests }).diagnostics
    expect(unused).toMatchObject({ code: 2578, line: 1, inTypeTests: true })
    expect(unused?.learnerMessage).toBe("Your types accept something they should reject: `formatPrice('12')` should be a type error (a price must be a number).")
    expect(codes(strict, tests)).toEqual([])
  })

  it('never emits the type tests', () => {
    const result = compile('const x = 1', { typeTests: "// @ts-expect-error\nconst y: number = 'no'" })
    expect(result.js).not.toContain('const y')
  })

  it('separates the Worker and DOM environments', () => {
    expect(compile('document.title = "x"', { environment: 'worker' }).diagnostics.map((d) => d.code)).toEqual([2584])
    expect(compile('document.title = "x"', { environment: 'dom' }).diagnostics).toEqual([])
    expect(compile('setTimeout(() => fetch("/api"), 10)', { environment: 'worker' }).diagnostics).toEqual([])
  })

  it('reads no files outside the bundled lib files', () => {
    expect(codes("import fs from 'node:fs'\nfs.readFileSync('/etc/passwd')")).toEqual([MODULE_SYNTAX_CODE, 2792])
    expect(codes('/// <reference path="/etc/passwd" />\nconst x = 1')).toEqual([6231])
  })

  it('asks the lib reader only for lib file names', () => {
    const requested: string[] = []
    const spying = createTypeScriptCompiler((name) => { requested.push(name); return readNodeLib(name) })
    spying('/// <reference path="../secret.d.ts" />\nimport x from "./other"\nconst y: number = x', { environment: 'dom' })
    expect(requested.length).toBeGreaterThan(0)
    expect(requested.every((name) => /^lib\.[a-z0-9.]+\.d\.ts$/.test(name)), requested.join(' ')).toBe(true)
  })

  it('explains that import and export are not supported', () => {
    const result = compile('export function add(a: number, b: number) { return a + b }')
    expect(result.diagnostics.map((d) => d.code)).toEqual([MODULE_SYNTAX_CODE])
    expect(result.diagnostics[0]?.learnerMessage).toContain('cannot use import or export')
  })

  it('stops type checking at the time limit', () => {
    let clock = 0
    // Each reading of the clock advances it 1 ms, so a 50 ms limit runs out partway through.
    const limited = createTypeScriptCompiler(readNodeLib, { timeLimitMs: 50, now: () => clock++ })
    const source = Array.from({ length: 200 }, (_, index) => `function f${index}(value: number): number { return value + ${index} }`).join('\n')
    const result = limited(source)
    expect(result.diagnostics.map((d) => d.code)).toEqual([TIME_LIMIT_CODE])
    expect(result.js).toBe('')
  })

  it('refuses source above the size limit without compiling it', () => {
    const result = compile('x'.repeat(64 * 1024 + 1))
    expect(result.js).toBe('')
    expect(result.diagnostics[0]?.code).toBe(SOURCE_TOO_LONG_CODE)
  })
})

describe('lib files', () => {
  for (const environment of ['worker', 'dom'] as TypeScriptEnvironment[]) {
    it(`lists exactly the files the compiler reads for ${environment}`, () => {
      const read = new Set<string>()
      const host = ts.createCompilerHost({})
      const options: ts.CompilerOptions = { strict: true, target: ts.ScriptTarget.ES2022, lib: ROOT_LIBS[environment], types: [], noEmit: true }
      const program = ts.createProgram(['/x.ts'], options, {
        ...host,
        fileExists: (file) => file === '/x.ts' || host.fileExists(file),
        getSourceFile: (file, version) => {
          if (file === '/x.ts') return ts.createSourceFile(file, '', version)
          read.add(file.split('/').pop()!)
          return host.getSourceFile(file, version)
        },
      })
      program.getSemanticDiagnostics()
      expect([...read].sort()).toEqual([...LIB_FILES[environment]].sort())
      for (const file of LIB_FILES[environment]) expect(readNodeLib(file), file).toBeTypeOf('string')
    })
  }

  it('keeps the browser lib bundles in step with the lib list', () => {
    const bundled = (group: string) => [...readFileSync(new URL(`../browser/libs/${group}.ts`, import.meta.url), 'utf8').matchAll(/^ {2}'([^']+)'/gm)].map((m) => m[1])
    expect([...bundled('es'), ...bundled('webworker')].sort()).toEqual([...LIB_FILES.worker].sort())
    expect([...bundled('es'), ...bundled('dom')].sort()).toEqual([...LIB_FILES.dom].sort())
  })

  it('refuses names that are not lib files', () => {
    expect(readNodeLib('../package.json')).toBeUndefined()
    expect(readNodeLib('lib.es5.d.ts/../../package.json')).toBeUndefined()
  })
})
