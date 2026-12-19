import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import ts from 'typescript'
import { createTypeScriptCompiler, type TypeScriptCompile } from './compile'

// The installed package's lib folder. This works from ES modules, from the
// server's CommonJS bundle (where typescript stays external) and under tsx.
const libDir = dirname(ts.getDefaultLibFilePath({}))

/** Reads lib files from the installed `typescript` package. */
export function readNodeLib(fileName: string): string | undefined {
  if (!/^lib\.[a-z0-9.]+\.d\.ts$/.test(fileName)) return undefined
  try {
    return readFileSync(join(libDir, fileName), 'utf8')
  } catch {
    return undefined
  }
}

let shared: TypeScriptCompile | undefined

/** One compiler per process, so parsed lib files are reused between checks. */
export function nodeTypeScriptCompiler(): TypeScriptCompile {
  shared ??= createTypeScriptCompiler(readNodeLib)
  return shared
}
