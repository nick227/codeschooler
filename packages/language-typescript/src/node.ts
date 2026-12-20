import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import ts from 'typescript'
import { createTypeScriptCompilers, type TypeScriptCompile, type TypeScriptCompilers, type TypeScriptProjectCompile } from './compile'
import { nodeReactTypeFiles } from '@code-trainer/language-react/node'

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

let shared: TypeScriptCompilers | undefined

/** One set of compilers per process, so parsed lib files are reused between checks. */
function nodeCompilers(): TypeScriptCompilers {
  // React's types are read the first time React code is compiled.
  shared ??= createTypeScriptCompilers(readNodeLib, {}, (path) => nodeReactTypeFiles()[path])
  return shared
}

export function nodeTypeScriptCompiler(): TypeScriptCompile {
  return nodeCompilers().compile
}

export function nodeTypeScriptProjectCompiler(): TypeScriptProjectCompile {
  return nodeCompilers().compileProject
}
