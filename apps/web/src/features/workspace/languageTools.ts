import { observeSource, parse, type Diagnostic, type ParseResult, type SourceObservation } from '@code-trainer/language-javascript'
import type { CompileTypeScript } from '@code-trainer/evaluators'
import type { CompileResult, TypeDiagnostic } from '@code-trainer/language-typescript'

export type ChallengeLanguage = 'javascript' | 'typescript'

export function challengeLanguage(challenge: { language?: string }): ChallengeLanguage {
  return challenge.language === 'typescript' ? 'typescript' : 'javascript'
}

/**
 * Syntax checks that run on every keystroke. JavaScript uses the fast acorn
 * parser. TypeScript syntax is checked by the compiler in its Worker, so here
 * TypeScript source is treated as runnable whenever it is not empty.
 */
export function parseSource(source: string, language: ChallengeLanguage): ParseResult {
  return language === 'typescript' ? { valid: true } : parse(source)
}

export function observeLanguageSource(source: string, language: ChallengeLanguage): SourceObservation {
  if (language === 'javascript') return observeSource(source)
  return source.trim().length === 0 ? { state: 'empty', runnable: false } : { state: 'valid', runnable: true }
}

/** Loads the compiler Worker on first use, so JavaScript challenges never download it. */
export const compileInBrowser = async (...[source, options]: Parameters<CompileTypeScript>): Promise<CompileResult> => {
  const { compileTypeScript } = await import('@code-trainer/language-typescript/browser')
  return compileTypeScript(source, options)
}

/** Loads React the first time a React challenge runs, so other challenges never download it. */
export const loadReactInBrowser = async (): Promise<string> => {
  const { loadReactPrelude } = await import('@code-trainer/language-react/browser')
  return loadReactPrelude()
}

export function usesReact(challenge: { runtime?: { libraries?: readonly string[] } }): boolean {
  return challenge.runtime?.libraries?.includes('react') === true
}

export function checkContextFor(
  language: ChallengeLanguage,
  challenge: { runtime?: { libraries?: readonly string[] } } = {},
): { compileTypeScript?: CompileTypeScript; loadReactPrelude?: () => Promise<string> } {
  return {
    ...(language === 'typescript' ? { compileTypeScript: compileInBrowser } : {}),
    ...(usesReact(challenge) ? { loadReactPrelude: loadReactInBrowser } : {}),
  }
}

/** TypeScript reports syntax errors with codes 1000–1999. */
function isSyntaxError(diagnostic: TypeDiagnostic): boolean {
  return !diagnostic.inTypeTests && diagnostic.code >= 1000 && diagnostic.code < 2000
}

export function toEditorDiagnostic(diagnostic: TypeDiagnostic): Diagnostic {
  return { message: diagnostic.learnerMessage, raw: diagnostic.message, line: diagnostic.line, column: diagnostic.column, severity: 'error' }
}

/** The first TypeScript syntax error, shown the same way as a JavaScript syntax error. */
export function typeScriptSyntaxError(diagnostics: TypeDiagnostic[] | undefined): Diagnostic | undefined {
  const found = diagnostics?.find(isSyntaxError)
  return found ? toEditorDiagnostic(found) : undefined
}
