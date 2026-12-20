import { createHash } from 'node:crypto'

export function normalizeCommunitySource(source: string): string {
  return source.replace(/\r\n?/g, '\n').trim()
}

export function hashCommunityContent(source: string): string {
  return createHash('sha256').update(normalizeCommunitySource(source)).digest('hex')
}

export function matchesReferenceSolution(source: string, referenceSolution: string): boolean {
  return hashCommunityContent(source) === hashCommunityContent(referenceSolution)
}

export function hashProjectCommunityContent(files: ReadonlyArray<{ path: string; content: string }>): string {
  const canonicalFiles = [...files]
    .sort((left, right) => left.path < right.path ? -1 : left.path > right.path ? 1 : 0)
    .map(({ path, content }) => [path, normalizeCommunitySource(content)])
  return createHash('sha256').update(JSON.stringify(canonicalFiles)).digest('hex')
}

export function matchesProjectReference(
  files: ReadonlyArray<{ path: string; content: string }>,
  referenceFiles: ReadonlyArray<{ path: string; content: string }>,
): boolean {
  return hashProjectCommunityContent(files) === hashProjectCommunityContent(referenceFiles)
}

export function defaultCommunityTitle(title: string, createdAt: Date): string {
  const date = new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(createdAt)
  return `${title} — ${date}`
}
