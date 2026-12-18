import ts from 'typescript'
import { LIB_FILES, ROOT_LIBS, type TypeScriptEnvironment } from './libFiles'
import { learnerMessage } from './messages'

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

export type TypeScriptCompile = (source: string, options?: CompileOptions) => CompileResult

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

/**
 * Creates a compiler that reads lib files through `readLib`. Parsed lib files
 * are cached, so only the first compile in each environment pays for parsing
 * them. The compiler reads the learner's code but never executes it.
 */
export function createTypeScriptCompiler(readLib: LibraryReader, { timeLimitMs = 2000, now = Date.now }: CompilerLimits = {}): TypeScriptCompile {
  const libCache = new Map<string, ts.SourceFile>()

  const libSourceFile = (fileName: string): ts.SourceFile | undefined => {
    const name = fileName.slice(LIB_DIR.length)
    const cached = libCache.get(name)
    if (cached) return cached
    const text = readLib(name)
    if (text === undefined) return undefined
    const file = ts.createSourceFile(fileName, text, ts.ScriptTarget.ES2022)
    libCache.set(name, file)
    return file
  }

  return function compile(source, { environment = 'worker', typeTests } = {}) {
    if (source.length > MAX_TYPESCRIPT_SOURCE_LENGTH) {
      const message = `The code is longer than ${MAX_TYPESCRIPT_SOURCE_LENGTH} characters, so it was not checked.`
      return { js: '', diagnostics: [{ code: SOURCE_TOO_LONG_CODE, line: 1, column: 1, message, learnerMessage: message, inTypeTests: false }] }
    }
    const tests = typeTests?.trim() ? typeTests : ''
    const text = tests ? `${source}\n${tests}` : source
    const learnerLineCount = source.split('\n').length
    const options = compilerOptions(environment)
    const allowedLibs = new Set(LIB_FILES[environment])

    const host: ts.CompilerHost = {
      getSourceFile: (fileName, languageVersion) => {
        if (fileName === LEARNER_FILE) return ts.createSourceFile(fileName, text, languageVersion, true)
        if (fileName.startsWith(LIB_DIR) && allowedLibs.has(fileName.slice(LIB_DIR.length))) return libSourceFile(fileName)
        return undefined
      },
      getDefaultLibFileName: () => `${LIB_DIR}lib.d.ts`,
      getDefaultLibLocation: () => LIB_DIR,
      writeFile: () => {},
      getCurrentDirectory: () => '/',
      getCanonicalFileName: (fileName) => fileName,
      useCaseSensitiveFileNames: () => true,
      getNewLine: () => '\n',
      fileExists: (fileName) => fileName === LEARNER_FILE || (fileName.startsWith(LIB_DIR) && allowedLibs.has(fileName.slice(LIB_DIR.length))),
      readFile: (fileName) => (fileName === LEARNER_FILE ? text : readLib(fileName.slice(LIB_DIR.length))),
      directoryExists: () => true,
      getDirectories: () => [],
    }

    const program = ts.createProgram([LEARNER_FILE], options, host)
    const testLines = tests.split('\n')
    // The checker polls this token as it works, so slow type checking stops
    // at the time limit instead of blocking the thread.
    const deadline = now() + timeLimitMs
    const token: ts.CancellationToken = {
      isCancellationRequested: () => now() > deadline,
      throwIfCancellationRequested: () => {
        if (now() > deadline) throw new ts.OperationCanceledException()
      },
    }
    let found: readonly ts.Diagnostic[]
    try {
      found = ts.getPreEmitDiagnostics(program, undefined, token)
    } catch (error) {
      if (!(error instanceof ts.OperationCanceledException)) throw error
      const message = `Type checking took longer than ${timeLimitMs / 1000} seconds, so it stopped. Simplify the types and try again.`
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

    const learnerFile = program.getSourceFile(LEARNER_FILE)
    if (learnerFile && ts.isExternalModule(learnerFile)) {
      const message = 'A challenge runs as one script, so it cannot use import or export. Remove them and keep the code in this file.'
      diagnostics.unshift({ code: MODULE_SYNTAX_CODE, line: 1, column: 1, message, learnerMessage: message, inTypeTests: false })
    }

    const js = ts.transpileModule(source, {
      compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
      reportDiagnostics: false,
    }).outputText

    return { js, diagnostics }
  }
}
