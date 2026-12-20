import ts from 'typescript'
import { LIB_FILES, ROOT_LIBS, type TypeScriptEnvironment } from './libFiles'
import { isReactModuleSpecifier, REACT_MODULE_SPECIFIERS } from '@code-trainer/language-react/modules'
import { learnerMessage } from './messages'
import { rewriteReactImports } from './reactImports'
import { transpilePreservingLines } from './transpile'
import { VIRTUAL_MODULE_DECLARATIONS } from './virtualModules'

/** One compiler error, with its position in the learner's code or in the authored type tests. */
export interface TypeDiagnostic {
  code: number
  /** 1-based line, counted within the learner's code or within the type tests. */
  line: number
  /** 1-based column. */
  column: number
  /** The compiler's own message. */
  message: string
  /** A plain-language explanation for learners. */
  learnerMessage: string
  /** True when the error is in the authored type tests, not in the learner's code. */
  inTypeTests: boolean
}

export interface CompileOptions {
  environment?: TypeScriptEnvironment
  /**
   * React (docs/40): the code is TSX, may import from React, and is checked
   * against React's types. The emitted script reads React from the runtime.
   */
  react?: boolean
  /** TypeScript appended to the learner's code for type checking only. It is never run. */
  typeTests?: string
}

export interface CompileResult {
  /** The learner's code as plain JavaScript. Type tests are never emitted. */
  js: string
  diagnostics: TypeDiagnostic[]
}

/** Returns the text of a TypeScript lib file such as `lib.es5.d.ts`, or undefined. */
export type LibraryReader = (fileName: string) => string | undefined

/**
 * Returns a package file the compiler may read, by its /node_modules path,
 * or undefined. React's type declarations come through here.
 */
export type ModuleFileReader = (path: string) => string | undefined

const MODULES_DIR = '/node_modules/'

export type TypeScriptCompile = (source: string, options?: CompileOptions) => CompileResult

/** One file of a project, as the learner and the checks see it. */
export interface ProjectSourceFile {
  path: string
  content: string
}

export interface ProjectCompileOptions {
  /** Projects run in the DOM preview by default. */
  environment?: TypeScriptEnvironment
  /** React (docs/40): .tsx files are checked against React's types. */
  react?: boolean
  /**
   * TypeScript type-checked as an extra project file, `TYPE_TESTS_PATH`, and
   * never run. It may import the learner's modules by absolute path.
   */
  typeTests?: string
}

/** A compiler error in one project file. */
export interface ProjectTypeDiagnostic extends TypeDiagnostic {
  /** The file, for example /js/store.ts, or TYPE_TESTS_PATH for type tests. */
  path: string
}

export interface ProjectCompileResult {
  /** Every learner `.ts` file as JavaScript, with each statement on its original line. */
  files: Array<{ path: string; js: string }>
  diagnostics: ProjectTypeDiagnostic[]
}

export type TypeScriptProjectCompile = (files: ProjectSourceFile[], options?: ProjectCompileOptions) => ProjectCompileResult

/** Where a project's type tests live while they are checked. */
export const TYPE_TESTS_PATH = '/__checks__/types.test.ts'
/** Total size of a project's TypeScript files beyond which it is not checked. */
export const MAX_TYPESCRIPT_PROJECT_LENGTH = 256 * 1024
const VIRTUAL_DECLARATIONS_PATH = '/__runtime__/virtual-modules.d.ts'
const CHECKS_PREFIX = '/__checks__/'

/** Source larger than this is not compiled, in the browser or on the server. */
export const MAX_TYPESCRIPT_SOURCE_LENGTH = 64 * 1024
/** Not a compiler code: reported when the source is over the size limit. */
export const SOURCE_TOO_LONG_CODE = 90002
/** Not a compiler code: reported when type checking takes longer than the time limit. */
export const TIME_LIMIT_CODE = 90003

export interface CompilerLimits {
  /** Type checking stops after this long. Default 2000 ms. */
  timeLimitMs?: number
  /** Clock, replaceable in tests. */
  now?: () => number
}

export const TYPESCRIPT_VERSION = ts.version

const LEARNER_FILE = '/learner.ts'
const REACT_LEARNER_FILE = '/learner.tsx'
/** Not a compiler code: reported when learner code uses import or export. */
export const MODULE_SYNTAX_CODE = 90001
const LIB_DIR = '/'

/** Fixed options. Learners cannot change them. */
function compilerOptions(environment: TypeScriptEnvironment): ts.CompilerOptions {
  return {
    strict: true,
    target: ts.ScriptTarget.ES2022,
    lib: ROOT_LIBS[environment],
    types: [],
    noEmit: true,
    skipLibCheck: true,
  }
}

/** React challenges are modules that may import React, compiled as TSX. */
function reactCompilerOptions(environment: TypeScriptEnvironment): ts.CompilerOptions {
  return {
    ...compilerOptions(environment),
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    jsx: ts.JsxEmit.ReactJSX,
  }
}

/**
 * Projects add modules. Imports are written the way tsc expects for ES
 * modules (`./store.js` finds store.ts), JavaScript files such as the
 * provided server are read for their types but not checked, and each file
 * must compile on its own, because the linker compiles files one at a time.
 */
function projectCompilerOptions(environment: TypeScriptEnvironment): ts.CompilerOptions {
  return {
    ...compilerOptions(environment),
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    allowJs: true,
    checkJs: false,
    resolveJsonModule: true,
    isolatedModules: true,
    noImplicitOverride: true,
    jsx: ts.JsxEmit.ReactJSX,
  }
}

/** Parses package files once per compiler set, like lib files. */
function moduleHost(readModuleFile: ModuleFileReader) {
  const cache = new Map<string, ts.SourceFile>()
  return {
    exists: (fileName: string) => fileName.startsWith(MODULES_DIR) && readModuleFile(fileName) !== undefined,
    read: (fileName: string) => (fileName.startsWith(MODULES_DIR) ? readModuleFile(fileName) : undefined),
    sourceFile(fileName: string): ts.SourceFile | undefined {
      const cached = cache.get(fileName)
      if (cached) return cached
      const text = fileName.startsWith(MODULES_DIR) ? readModuleFile(fileName) : undefined
      if (text === undefined) return undefined
      const file = ts.createSourceFile(fileName, text, ts.ScriptTarget.ES2022)
      cache.set(fileName, file)
      return file
    },
  }
}
type ModuleHost = ReturnType<typeof moduleHost>
const NO_MODULES: ModuleHost = moduleHost(() => undefined)

/** Runs the checker with a deadline. Returns undefined when the deadline passes. */
function diagnoseWithin(program: ts.Program, timeLimitMs: number, now: () => number): readonly ts.Diagnostic[] | undefined {
  // The checker polls this token as it works, so slow type checking stops
  // at the time limit instead of blocking the thread.
  const deadline = now() + timeLimitMs
  const token: ts.CancellationToken = {
    isCancellationRequested: () => now() > deadline,
    throwIfCancellationRequested: () => {
      if (now() > deadline) throw new ts.OperationCanceledException()
    },
  }
  try {
    return ts.getPreEmitDiagnostics(program, undefined, token)
  } catch (error) {
    if (!(error instanceof ts.OperationCanceledException)) throw error
    return undefined
  }
}

function timeLimitMessage(timeLimitMs: number): string {
  return `Type checking took longer than ${timeLimitMs / 1000} seconds, so it stopped. Simplify the types and try again.`
}

function libraryHost(readLib: LibraryReader) {
  const libCache = new Map<string, ts.SourceFile>()
  return (fileName: string): ts.SourceFile | undefined => {
    const name = fileName.slice(LIB_DIR.length)
    const cached = libCache.get(name)
    if (cached) return cached
    const text = readLib(name)
    if (text === undefined) return undefined
    const file = ts.createSourceFile(fileName, text, ts.ScriptTarget.ES2022)
    libCache.set(name, file)
    return file
  }
}

export interface TypeScriptCompilers {
  compile: TypeScriptCompile
  compileProject: TypeScriptProjectCompile
}

/**
 * Creates the single-file and project compilers. They share parsed lib
 * files, so only the first compile in each environment pays for parsing
 * them. Neither compiler runs the code it reads.
 */
export function createTypeScriptCompilers(
  readLib: LibraryReader,
  limits: CompilerLimits & { projectTimeLimitMs?: number } = {},
  readModuleFile: ModuleFileReader = () => undefined,
): TypeScriptCompilers {
  const libSourceFile = libraryHost(readLib)
  const modules = moduleHost(readModuleFile)
  return {
    compile: createTypeScriptCompiler(readLib, limits, libSourceFile, modules),
    compileProject: createProjectCompiler(readLib, limits, libSourceFile, modules),
  }
}

function createProjectCompiler(
  readLib: LibraryReader,
  { projectTimeLimitMs = 4000, now = Date.now }: CompilerLimits & { projectTimeLimitMs?: number },
  libSourceFile: (fileName: string) => ts.SourceFile | undefined,
  modules: ModuleHost,
): TypeScriptProjectCompile {
  return function compileProject(files, { environment = 'dom', typeTests, react = false } = {}) {
    const packages = react ? modules : NO_MODULES
    const isLearnerTs = (path: string) => /\.(ts|mts|tsx)$/.test(path) && !path.endsWith('.d.ts') && !path.startsWith(CHECKS_PREFIX)
    const learnerTs = files.filter((file) => isLearnerTs(file.path))
    const size = learnerTs.reduce((total, file) => total + file.content.length, 0)
    if (size > MAX_TYPESCRIPT_PROJECT_LENGTH) {
      const message = `The TypeScript files are longer than ${MAX_TYPESCRIPT_PROJECT_LENGTH} characters in total, so they were not checked.`
      const path = learnerTs[0]?.path ?? '/'
      return { files: [], diagnostics: [{ path, code: SOURCE_TOO_LONG_CODE, line: 1, column: 1, message, learnerMessage: message, inTypeTests: false }] }
    }

    const texts = new Map(files.map((file) => [file.path, file.content]))
    const tests = typeTests?.trim() ? typeTests : ''
    // React type tests may render components, so they are checked as TSX.
    const testsPath = react ? `${TYPE_TESTS_PATH}x` : TYPE_TESTS_PATH
    if (tests) texts.set(testsPath, tests)
    texts.set(VIRTUAL_DECLARATIONS_PATH, VIRTUAL_MODULE_DECLARATIONS)
    const allowedLibs = new Set(LIB_FILES[environment])
    const isLib = (fileName: string) => fileName.startsWith(LIB_DIR) && allowedLibs.has(fileName.slice(LIB_DIR.length))
    const directories = new Set<string>()
    for (const path of texts.keys()) {
      const parts = path.split('/')
      for (let end = 1; end < parts.length; end++) directories.add(parts.slice(0, end).join('/') || '/')
    }

    const host: ts.CompilerHost = {
      getSourceFile: (fileName, languageVersion) => {
        const text = texts.get(fileName)
        if (text !== undefined) return ts.createSourceFile(fileName, text, languageVersion, true)
        return isLib(fileName) ? libSourceFile(fileName) : packages.sourceFile(fileName)
      },
      getDefaultLibFileName: () => `${LIB_DIR}lib.d.ts`,
      getDefaultLibLocation: () => LIB_DIR,
      writeFile: () => {},
      getCurrentDirectory: () => '/',
      getCanonicalFileName: (fileName) => fileName,
      useCaseSensitiveFileNames: () => true,
      getNewLine: () => '\n',
      fileExists: (fileName) => texts.has(fileName) || isLib(fileName) || packages.exists(fileName),
      readFile: (fileName) => texts.get(fileName) ?? (isLib(fileName) ? readLib(fileName.slice(LIB_DIR.length)) : packages.read(fileName)),
      directoryExists: (directory) => directories.has(directory.replace(/\/$/, '') || '/') || (react && directory.startsWith(MODULES_DIR.slice(0, -1))),
      getDirectories: () => [],
    }

    const roots = [VIRTUAL_DECLARATIONS_PATH, ...learnerTs.map((file) => file.path), ...(tests ? [testsPath] : [])]
    const program = ts.createProgram(roots, projectCompilerOptions(environment), host)
    const found = diagnoseWithin(program, projectTimeLimitMs, now)
    if (!found) {
      const message = timeLimitMessage(projectTimeLimitMs)
      return { files: [], diagnostics: [{ path: learnerTs[0]?.path ?? '/', code: TIME_LIMIT_CODE, line: 1, column: 1, message, learnerMessage: message, inTypeTests: false }] }
    }
    const testLines = tests.split('\n')
    const diagnostics = found
      .filter((diagnostic) => diagnostic.category === ts.DiagnosticCategory.Error)
      .flatMap((diagnostic): ProjectTypeDiagnostic[] => {
        const fileName = diagnostic.file?.fileName ?? learnerTs[0]?.path ?? '/'
        const inTypeTests = fileName === testsPath
        const path = inTypeTests ? TYPE_TESTS_PATH : fileName
        // Only the learner's TypeScript and the type tests are reported; the
        // provided JavaScript and the check files are read, never judged.
        if (diagnostic.file && !inTypeTests && !isLearnerTs(path)) return []
        const message = ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n')
        let line = 1
        let column = 1
        if (diagnostic.file && diagnostic.start !== undefined) {
          const position = diagnostic.file.getLineAndCharacterOfPosition(diagnostic.start)
          line = position.line + 1
          column = position.character + 1
        }
        return [{ path, code: diagnostic.code, line, column, message, learnerMessage: learnerMessage(diagnostic.code, message, inTypeTests ? testLines : undefined, line), inTypeTests }]
      })

    return {
      files: learnerTs.map((file) => ({ path: file.path, js: transpilePreservingLines(file.content, file.path) })),
      diagnostics,
    }
  }
}

/**
 * Creates a compiler that reads lib files through `readLib`. Parsed lib files
 * are cached, so only the first compile in each environment pays for parsing
 * them. The compiler reads the learner's code but never executes it.
 */
export function createTypeScriptCompiler(
  readLib: LibraryReader,
  { timeLimitMs = 2000, now = Date.now }: CompilerLimits = {},
  libSourceFile: (fileName: string) => ts.SourceFile | undefined = libraryHost(readLib),
  modules: ModuleHost = NO_MODULES,
): TypeScriptCompile {

  return function compile(source, { environment = 'worker', typeTests, react = false } = {}) {
    const learnerPath = react ? REACT_LEARNER_FILE : LEARNER_FILE
    const packages = react ? modules : NO_MODULES
    if (source.length > MAX_TYPESCRIPT_SOURCE_LENGTH) {
      const message = `The code is longer than ${MAX_TYPESCRIPT_SOURCE_LENGTH} characters, so it was not checked.`
      return { js: '', diagnostics: [{ code: SOURCE_TOO_LONG_CODE, line: 1, column: 1, message, learnerMessage: message, inTypeTests: false }] }
    }
    const tests = typeTests?.trim() ? typeTests : ''
    const text = tests ? `${source}\n${tests}` : source
    const learnerLineCount = source.split('\n').length
    const options = react ? reactCompilerOptions(environment) : compilerOptions(environment)
    const allowedLibs = new Set(LIB_FILES[environment])
    const isLib = (fileName: string) => fileName.startsWith(LIB_DIR) && allowedLibs.has(fileName.slice(LIB_DIR.length))

    const host: ts.CompilerHost = {
      getSourceFile: (fileName, languageVersion) => {
        if (fileName === learnerPath) return ts.createSourceFile(fileName, text, languageVersion, true)
        if (isLib(fileName)) return libSourceFile(fileName)
        return packages.sourceFile(fileName)
      },
      getDefaultLibFileName: () => `${LIB_DIR}lib.d.ts`,
      getDefaultLibLocation: () => LIB_DIR,
      writeFile: () => {},
      getCurrentDirectory: () => '/',
      getCanonicalFileName: (fileName) => fileName,
      useCaseSensitiveFileNames: () => true,
      getNewLine: () => '\n',
      fileExists: (fileName) => fileName === learnerPath || isLib(fileName) || packages.exists(fileName),
      readFile: (fileName) => (fileName === learnerPath ? text : isLib(fileName) ? readLib(fileName.slice(LIB_DIR.length)) : packages.read(fileName)),
      directoryExists: () => true,
      getDirectories: () => [],
    }

    const program = ts.createProgram([learnerPath], options, host)
    const testLines = tests.split('\n')
    const found = diagnoseWithin(program, timeLimitMs, now)
    if (!found) {
      const message = timeLimitMessage(timeLimitMs)
      return { js: '', diagnostics: [{ code: TIME_LIMIT_CODE, line: 1, column: 1, message, learnerMessage: message, inTypeTests: false }] }
    }
    const diagnostics = found
      .filter((diagnostic) => diagnostic.category === ts.DiagnosticCategory.Error)
      .map((diagnostic): TypeDiagnostic => {
        const message = ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n')
        let line = 1
        let column = 1
        if (diagnostic.file && diagnostic.start !== undefined) {
          const position = diagnostic.file.getLineAndCharacterOfPosition(diagnostic.start)
          line = position.line + 1
          column = position.character + 1
        }
        const inTypeTests = line > learnerLineCount
        if (inTypeTests) line -= learnerLineCount
        return {
          code: diagnostic.code,
          line,
          column,
          message,
          learnerMessage: learnerMessage(diagnostic.code, message, inTypeTests ? testLines : undefined, line),
          inTypeTests,
        }
      })

    const learnerFile = program.getSourceFile(learnerPath)
    if (learnerFile && react) diagnostics.unshift(...reactModuleProblems(learnerFile, learnerLineCount))
    else if (learnerFile && ts.isExternalModule(learnerFile)) {
      const message = 'A challenge runs as one script, so it cannot use import or export. Remove them and keep the code in this file.'
      diagnostics.unshift({ code: MODULE_SYNTAX_CODE, line: 1, column: 1, message, learnerMessage: message, inTypeTests: false })
    }

    const js = react ? rewriteReactImports(transpilePreservingLines(source, 'learner.tsx')) : transpilePreservingLines(source)

    return { js, diagnostics }
  }
}

/**
 * A React challenge is still one script: it may import from React, which the
 * runtime provides, but nothing else, and it cannot export.
 */
function reactModuleProblems(file: ts.SourceFile, learnerLineCount: number): TypeDiagnostic[] {
  const problems: TypeDiagnostic[] = []
  const report = (node: ts.Node, message: string) => {
    const position = file.getLineAndCharacterOfPosition(node.getStart(file))
    if (position.line + 1 > learnerLineCount) return
    problems.push({ code: MODULE_SYNTAX_CODE, line: position.line + 1, column: position.character + 1, message, learnerMessage: message, inTypeTests: false })
  }
  const allowed = REACT_MODULE_SPECIFIERS.filter((specifier) => specifier !== 'react/jsx-runtime').join(', ')
  for (const statement of file.statements) {
    if (ts.isImportDeclaration(statement) && ts.isStringLiteral(statement.moduleSpecifier) && !isReactModuleSpecifier(statement.moduleSpecifier.text)) {
      report(statement, `A React challenge can import only from ${allowed}. Remove the import of "${statement.moduleSpecifier.text}".`)
    }
    const exported = ts.canHaveModifiers(statement) && ts.getModifiers(statement)?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword)
    if (exported || ts.isExportAssignment(statement) || ts.isExportDeclaration(statement)) {
      report(statement, 'A challenge runs as one script, so it cannot use export. Remove export and keep the code in this file.')
    }
  }
  return problems
}
