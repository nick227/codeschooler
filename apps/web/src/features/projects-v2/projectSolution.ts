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

export interface DiffLine {
  kind: 'same' | 'add' | 'remove'
  text: string
}

/** Simple LCS line diff between a learner's draft and the worked solution. */
export function diffLines(draftSource: string, solutionSource: string): DiffLine[] {
  const a = draftSource.split(/\r?\n/)
  const b = solutionSource.split(/\r?\n/)
  const m = a.length
  const n = b.length
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array<number>(n + 1).fill(0))
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      dp[i]![j] = a[i] === b[j] ? dp[i + 1]![j + 1]! + 1 : Math.max(dp[i + 1]![j]!, dp[i]![j + 1]!)
    }
  }
  const out: DiffLine[] = []
  let i = 0
  let j = 0
  while (i < m && j < n) {
    if (a[i] === b[j]) {
      out.push({ kind: 'same', text: a[i]! })
      i++
      j++
    } else if (dp[i + 1]![j]! >= dp[i]![j + 1]!) {
      out.push({ kind: 'remove', text: a[i]! })
      i++
    } else {
      out.push({ kind: 'add', text: b[j]! })
      j++
    }
  }
  while (i < m) out.push({ kind: 'remove', text: a[i++]! })
  while (j < n) out.push({ kind: 'add', text: b[j++]! })
  return out
}
