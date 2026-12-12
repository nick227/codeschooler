import { linkProjectModules } from './linker'
import { tipCalculatorEntryForChallenge, TIP_CALCULATOR_PROJECT_ID } from './tipCalculatorStarter'
import { VirtualFileSystem, type ProjectFileEntry } from './vfs'

export interface ProjectEvaluationSource {
  source: string
  entryPath: string
  modulePaths: string[]
}

/**
 * Build the classic script used for Judgment from submitted project files.
 * Pilot: Tip Calculator entries are known by challenge id.
 */
export function resolveProjectEvaluationSource(
  projectId: string,
  challengeId: string,
  files: ProjectFileEntry[],
): ProjectEvaluationSource {
  const vfs = new VirtualFileSystem(files)
  const entry =
    projectId === TIP_CALCULATOR_PROJECT_ID
      ? tipCalculatorEntryForChallenge(challengeId)
      : { entryPath: '/js/main.js' }
  const linked = linkProjectModules(vfs, entry.entryPath)
  return {
    source: linked.source,
    entryPath: linked.entryPath,
    modulePaths: linked.modulePaths,
  }
}
