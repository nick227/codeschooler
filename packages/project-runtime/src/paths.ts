import { PROJECT_LIMITS } from './limits'

export class PathError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'PathError'
  }
}

/** Normalize a project-relative path to `/segment/...` form. Rejects traversal and absolute hosts. */
export function normalizeProjectPath(input: string): string {
  if (typeof input !== 'string' || input.length === 0) {
    throw new PathError('Path is required')
  }
  if (input.includes('\0')) {
    throw new PathError('Path contains a null byte')
  }
  if (input.length > PROJECT_LIMITS.maxPathLength) {
    throw new PathError(`Path exceeds ${PROJECT_LIMITS.maxPathLength} characters`)
  }

  const trimmed = input.trim().replace(/\\/g, '/')
  if (trimmed.startsWith('file:') || trimmed.includes('://')) {
    throw new PathError('Absolute or remote paths are not allowed')
  }

  const parts = trimmed.split('/')
  const out: string[] = []
  for (const part of parts) {
    if (part === '' || part === '.') continue
    if (part === '..') {
      throw new PathError('Path traversal is not allowed')
    }
    if (part === '~' || part.includes(':')) {
      throw new PathError('Invalid path segment')
    }
    out.push(part)
  }

  if (out.length === 0) {
    throw new PathError('Path must include a file or directory name')
  }

  return `/${out.join('/')}`
}

export function dirname(path: string): string {
  const normalized = normalizeProjectPath(path)
  const index = normalized.lastIndexOf('/')
  if (index <= 0) return '/'
  return normalized.slice(0, index) || '/'
}

export function basename(path: string): string {
  const normalized = normalizeProjectPath(path)
  const index = normalized.lastIndexOf('/')
  return normalized.slice(index + 1)
}

/** Resolve a module specifier against the importing file; `..` may not climb above the project root. */
export function joinProjectPath(fromFile: string, relative: string): string {
  if (relative.startsWith('/')) return normalizeProjectPath(relative)
  const baseDir = dirname(fromFile)
  const segments = baseDir === '/' ? [] : baseDir.slice(1).split('/')
  for (const part of relative.replace(/\\/g, '/').split('/')) {
    if (part === '' || part === '.') continue
    if (part === '..') {
      if (segments.length === 0) throw new PathError(`Import climbs above the project root: ${relative}`)
      segments.pop()
      continue
    }
    segments.push(part)
  }
  return normalizeProjectPath(`/${segments.join('/')}`)
}

export function isDirectoryPath(path: string): boolean {
  return path.endsWith('/')
}
