import { CSSTYPE_STAND_IN, type ReactTypeFiles } from '../types'

let typeFiles: Promise<ReactTypeFiles> | undefined

/** React's type declarations for the compiler Worker, downloaded the first time they are needed. */
export function loadReactTypeFiles(): Promise<ReactTypeFiles> {
  typeFiles ??= import('./typeSources').then(({ typeSources }) => ({ ...CSSTYPE_STAND_IN, ...typeSources }))
  return typeFiles
}
