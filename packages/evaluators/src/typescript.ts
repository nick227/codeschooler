import type { Challenge } from '@code-trainer/content-schema'
import type { CompileOptions, CompileResult, TypeDiagnostic } from '@code-trainer/language-typescript'
import { typeCheckKey } from './evaluate'

/** Compiles TypeScript: the Node compiler on the server and in tests, a background Worker in the browser. */
export type CompileTypeScript = (source: string, options: CompileOptions) => CompileResult | Promise<CompileResult>

export interface PreparedSource {
  /** JavaScript to run: the learner's source unchanged, or the compiler's output for TypeScript. */
  source: string
  /** Compiler errors keyed by typeTests, for typeCheck checks. */
  typeChecks?: Record<string, TypeDiagnostic[]>
  /** Compiler errors in the learner's code alone, for the editor and the results panel. */
  typeDiagnostics?: TypeDiagnostic[]
}

/**
 * Turns submitted source into runnable JavaScript plus the facts Judgment
 * needs. JavaScript passes through. TypeScript is compiled once without type
 * tests and once for each distinct set of type tests; the type tests are never
 * run. Browser and server share this function so both judge the same way.
 */
export async function prepareSource(source: string, challenge: Pick<Challenge, 'language' | 'checks' | 'runtime'>, compile?: CompileTypeScript): Promise<PreparedSource> {
  if (challenge.language !== 'typescript') return { source }
  if (!compile) throw new Error('A TypeScript challenge needs a TypeScript compiler.')
  const environment = challenge.runtime?.environment === 'dom' ? 'dom' : 'worker'
  const base = await compile(source, { environment })
  const typeChecks: Record<string, TypeDiagnostic[]> = { '': base.diagnostics }
  for (const check of challenge.checks) {
    if (check.type !== 'typeCheck') continue
    const key = typeCheckKey(check)
    if (key in typeChecks) continue
    typeChecks[key] = (await compile(source, { environment, typeTests: key })).diagnostics
  }
  return { source: base.js, typeChecks, typeDiagnostics: base.diagnostics }
}
