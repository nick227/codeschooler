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

export interface DiffHunkLine extends DiffLine {
  lineNumber: number
}

export type DiffHunk = DiffHunkLine[]

/** Groups changed lines into compact hunks with `context` unchanged lines around each change. */
export function compactDiffHunks(draftSource: string, solutionSource: string, context = 2): DiffHunk[] {
  const lines = diffLines(draftSource, solutionSource)
  const numbered: DiffHunkLine[] = []
  let lineNum = 1
  for (const line of lines) {
    numbered.push({ ...line, lineNumber: lineNum })
    if (line.kind !== 'remove') lineNum++
  }
  const changedIndices = numbered
    .map((line, index) => (line.kind !== 'same' ? index : -1))
    .filter((index) => index !== -1)
  if (changedIndices.length === 0) return []

  const ranges: Array<[number, number]> = []
  for (const idx of changedIndices) {
    const start = Math.max(0, idx - context)
    const end = Math.min(numbered.length - 1, idx + context)
    const prev = ranges[ranges.length - 1]
    if (prev && start <= prev[1] + 1) prev[1] = Math.max(prev[1], end)
    else ranges.push([start, end])
  }
  return ranges.map(([start, end]) => numbered.slice(start, end + 1))
}
