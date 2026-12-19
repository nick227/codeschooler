/**
 * React's type declarations, as the compiler sees them. They are served at
 * /node_modules paths so `import { useState } from 'react'` resolves the way
 * it does in a real project.
 */

/** Files read from installed packages: [virtual path, package, file in the package]. */
export const REACT_TYPE_FILES = [
  ['/node_modules/@types/react/package.json', '@types/react', 'package.json'],
  ['/node_modules/@types/react/index.d.ts', '@types/react', 'index.d.ts'],
  ['/node_modules/@types/react/global.d.ts', '@types/react', 'global.d.ts'],
  ['/node_modules/@types/react/jsx-runtime.d.ts', '@types/react', 'jsx-runtime.d.ts'],
  ['/node_modules/@types/react-dom/package.json', '@types/react-dom', 'package.json'],
  ['/node_modules/@types/react-dom/index.d.ts', '@types/react-dom', 'index.d.ts'],
  ['/node_modules/@types/react-dom/client.d.ts', '@types/react-dom', 'client.d.ts'],
  ['/node_modules/@types/prop-types/package.json', '@types/prop-types', 'package.json'],
  ['/node_modules/@types/prop-types/index.d.ts', '@types/prop-types', 'index.d.ts'],
] as const

/**
 * React's types use one name from csstype, whose full declarations are
 * 895 KB. This stand-in accepts any style property, so `style={{ color }}`
 * type-checks; misspelled CSS property names are not caught.
 */
export const CSSTYPE_STAND_IN: Record<string, string> = {
  '/node_modules/csstype/package.json': '{ "name": "csstype", "version": "3.2.3", "types": "index.d.ts" }',
  '/node_modules/csstype/index.d.ts':
    'export interface Properties<TLength = (string & {}) | 0, TTime = string & {}> {\n  [property: string]: string | number | undefined\n}\n',
}

/** Every React type file, keyed by virtual path. */
export type ReactTypeFiles = Record<string, string>
