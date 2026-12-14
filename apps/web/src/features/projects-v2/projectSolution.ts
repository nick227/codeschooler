import type { ProjectFileEntry } from '@code-trainer/project-runtime'
import { isReservedProjectPath, normalizeProjectPath } from '@code-trainer/project-runtime'

/** Only authored path-labelled fences become files; prose and private checks never do. */
export function projectSolutionFiles(message: string): ProjectFileEntry[] {
  const files: ProjectFileEntry[] = []
  const lines = message.split(/\r?\n/)
  for (let index = 0; index < lines.length; index++) {
    const match = /^```[\w+-]+\s+(\/?[^\s]+)\s*$/.exec(lines[index]!)
    if (!match) continue
    const content: string[] = []
    while (++index < lines.length && lines[index]!.trim() !== '```') content.push(lines[index]!)
    if (index >= lines.length) return []
    try {
      const path = normalizeProjectPath(match[1]!)
      if (isReservedProjectPath(path) || files.some((file) => file.path === path)) return []
      files.push({ path, content: content.join('\n') + '\n' })
    } catch { return [] }
  }
  return files
}
