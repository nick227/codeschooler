import { reactBootstrap } from '../bootstrap'

let prelude: Promise<string> | undefined

/** The React bootstrap script. React is downloaded the first time it is needed, then cached. */
export function loadReactPrelude(): Promise<string> {
  prelude ??= import('./sources').then(({ sources }) => reactBootstrap(sources))
  return prelude
}
