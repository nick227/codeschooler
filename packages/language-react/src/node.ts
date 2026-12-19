import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { reactBootstrap } from './bootstrap'
import { CSSTYPE_STAND_IN, REACT_TYPE_FILES, type ReactTypeFiles } from './types'

// Works from ES modules, under tsx and from the server's CommonJS bundle,
// where react, react-dom and the @types packages are installed dependencies.
const resolver = createRequire(typeof __filename === 'string' ? __filename : import.meta.url)

function packageDir(name: string): string {
  return dirname(resolver.resolve(`${name}/package.json`))
}

let prelude: string | undefined
let typeFiles: ReactTypeFiles | undefined

/** The React bootstrap script, read once per process. */
export function nodeReactPrelude(): string {
  prelude ??= reactBootstrap({
    react: readFileSync(join(packageDir('react'), 'umd/react.production.min.js'), 'utf8'),
    reactDom: readFileSync(join(packageDir('react-dom'), 'umd/react-dom.production.min.js'), 'utf8'),
  })
  return prelude
}

/** React's type declarations for the compiler, read once per process. */
export function nodeReactTypeFiles(): ReactTypeFiles {
  if (!typeFiles) {
    const files: ReactTypeFiles = { ...CSSTYPE_STAND_IN }
    for (const [path, name, file] of REACT_TYPE_FILES) files[path] = readFileSync(join(packageDir(name), file), 'utf8')
    typeFiles = files
  }
  return typeFiles
}
