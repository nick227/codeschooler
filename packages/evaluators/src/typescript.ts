import type { Challenge } from '@code-trainer/content-schema'
import type { CompileOptions, CompileResult, ProjectCompileOptions, ProjectCompileResult, ProjectSourceFile, TypeDiagnostic } from '@code-trainer/language-typescript'
import { resolveProjectEvaluationSource, type ProjectFileEntry, type ProjectRuntimeDefinition } from '@code-trainer/project-runtime'
import { typeCheckKey } from './evaluate'

/** Compiles TypeScript: the Node compiler on the server and in tests, a background Worker in the browser. */
export type CompileTypeScript = (source: string, options: CompileOptions) => CompileResult | Promise<CompileResult>

/** Type-checks a project's files together and compiles each TypeScript file. */
export type CompileTypeScriptProject = (files: ProjectSourceFile[], options: ProjectCompileOptions) => ProjectCompileResult | Promise<ProjectCompileResult>

/** True when the runtime loads React before the learner's code (docs/40). */
export function usesReact(challenge: Partial<Pick<Challenge, 'runtime'>>): boolean {
  return challenge.runtime?.libraries?.includes('react') === true
}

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
  const react = usesReact(challenge)
  const base = await compile(source, { environment, react })
  const typeChecks: Record<string, TypeDiagnostic[]> = { '': base.diagnostics }
  for (const check of challenge.checks) {
    if (check.type !== 'typeCheck') continue
    const key = typeCheckKey(check)
    if (key in typeChecks) continue
    typeChecks[key] = (await compile(source, { environment, react, typeTests: key })).diagnostics
  }
  return { source: base.js, typeChecks, typeDiagnostics: base.diagnostics }
}

export interface PreparedProjectFiles {
  /** The learner's files with each TypeScript file replaced by its JavaScript. */
  files: ProjectFileEntry[]
  typeChecks?: Record<string, TypeDiagnostic[]>
  /** Compiler errors in the learner's files, each with its path. */
  typeDiagnostics?: Array<TypeDiagnostic & { path: string }>
}

/**
 * The project form of prepareSource. The compiler sees the learner's files
 * and the check files together, so imports resolve the way they will when the
 * project is linked. Type tests are checked as one more file and never run.
 */
export async function prepareProjectFiles(
  learnerFiles: ProjectFileEntry[],
  checkFiles: ProjectFileEntry[],
  challenge: Pick<Challenge, 'language' | 'checks'> & Partial<Pick<Challenge, 'runtime'>>,
  compile?: CompileTypeScriptProject,
): Promise<PreparedProjectFiles> {
  if (challenge.language !== 'typescript') return { files: learnerFiles }
  if (!compile) throw new Error('A TypeScript project needs a TypeScript compiler.')
  const all = [...learnerFiles, ...checkFiles]
  const react = usesReact(challenge)
  const base = await compile(all, { environment: 'dom', react })
  const typeChecks: Record<string, TypeDiagnostic[]> = { '': base.diagnostics }
  for (const check of challenge.checks) {
    if (check.type !== 'typeCheck') continue
    const key = typeCheckKey(check)
    if (key in typeChecks) continue
    typeChecks[key] = (await compile(all, { environment: 'dom', react, typeTests: key })).diagnostics
  }
  const emitted = new Map(base.files.map((file) => [file.path, file.js]))
  const files = learnerFiles.map((file) => (emitted.has(file.path) ? { ...file, content: emitted.get(file.path)! } : file))
  return { files, typeChecks, typeDiagnostics: base.diagnostics }
}

/** Compiles a project when it is TypeScript, then links one milestone's checks into a single script. */
export async function prepareProjectSource(
  definition: ProjectRuntimeDefinition,
  evaluatePath: string,
  learnerFiles: ProjectFileEntry[],
  challenge: Pick<Challenge, 'language' | 'checks'> & Partial<Pick<Challenge, 'runtime'>>,
  compile?: CompileTypeScriptProject,
): Promise<PreparedSource> {
  const prepared = await prepareProjectFiles(learnerFiles, definition.checkFiles, challenge, compile)
  const source = resolveProjectEvaluationSource(definition, evaluatePath, prepared.files).source
  return {
    source,
    ...(prepared.typeChecks ? { typeChecks: prepared.typeChecks } : {}),
    ...(prepared.typeDiagnostics ? { typeDiagnostics: prepared.typeDiagnostics } : {}),
  }
}

/**
 * Prepares an authored fixture for Judgment. Project fixtures arrive already
 * linked; a TypeScript project's fixture also carries the files it was linked
 * from, and those are type-checked here.
 */
export async function prepareFixture(
  source: string,
  challenge: Pick<Challenge, 'language' | 'checks' | 'runtime'>,
  projectFiles: ProjectFileEntry[] | undefined,
  compilers: { compile?: CompileTypeScript; compileProject?: CompileTypeScriptProject },
): Promise<PreparedSource> {
  if (!projectFiles || challenge.language !== 'typescript') return prepareSource(source, challenge, compilers.compile)
  const prepared = await prepareProjectFiles(projectFiles, [], challenge, compilers.compileProject)
  return {
    source,
    ...(prepared.typeChecks ? { typeChecks: prepared.typeChecks } : {}),
    ...(prepared.typeDiagnostics ? { typeDiagnostics: prepared.typeDiagnostics } : {}),
  }
}
