import { PROJECT_LIMITS } from './limits'
import { basename, dirname, normalizeProjectPath, PathError } from './paths'

export type VfsNodeKind = 'file' | 'directory'

export interface VfsFileNode {
  kind: 'file'
  path: string
  content: string
}

export interface VfsDirectoryNode {
  kind: 'directory'
  path: string
}

export type VfsNode = VfsFileNode | VfsDirectoryNode

export interface ProjectFileEntry {
  path: string
  content: string
}

export interface ProjectSnapshot {
  schemaVersion: typeof PROJECT_LIMITS.schemaVersion
  projectId: string
  contentRevision: number
  files: ProjectFileEntry[]
  openPaths: string[]
  activePath: string
  updatedAt: string
}

export class VfsLimitError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'VfsLimitError'
  }
}

function byteLength(text: string): number {
  return new TextEncoder().encode(text).length
}

/**
 * In-memory project filesystem with normalized paths, directories, and caps.
 * Pure logic — shared by browser workspace, preview, and authoritative linker.
 */
export class VirtualFileSystem {
  private readonly files = new Map<string, string>()
  private readonly directories = new Set<string>(['/'])

  constructor(entries: ProjectFileEntry[] = []) {
    for (const entry of entries) {
      this.writeFile(entry.path, entry.content)
    }
  }

  static fromSnapshot(snapshot: Pick<ProjectSnapshot, 'files'>): VirtualFileSystem {
    return new VirtualFileSystem(snapshot.files)
  }

  listFiles(): ProjectFileEntry[] {
    return [...this.files.entries()]
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([path, content]) => ({ path, content }))
  }

  listTree(): VfsNode[] {
    const nodes: VfsNode[] = []
    for (const path of [...this.directories].sort()) {
      if (path === '/') continue
      nodes.push({ kind: 'directory', path })
    }
    for (const [path, content] of this.listFiles().map((file) => [file.path, file.content] as const)) {
      nodes.push({ kind: 'file', path, content })
    }
    return nodes
  }

  has(path: string): boolean {
    const normalized = normalizeProjectPath(path)
    return this.files.has(normalized) || this.directories.has(normalized)
  }

  readFile(path: string): string {
    const normalized = normalizeProjectPath(path)
    const content = this.files.get(normalized)
    if (content === undefined) {
      throw new PathError(`File not found: ${normalized}`)
    }
    return content
  }

  writeFile(path: string, content: string): void {
    const normalized = normalizeProjectPath(path)
    if (this.directories.has(normalized) && normalized !== '/') {
      throw new PathError(`Cannot write file over directory: ${normalized}`)
    }
    const size = byteLength(content)
    if (size > PROJECT_LIMITS.maxBytesPerFile) {
      throw new VfsLimitError(`File exceeds ${PROJECT_LIMITS.maxBytesPerFile} bytes`)
    }

    const nextFiles = new Map(this.files)
    nextFiles.set(normalized, content)
    if (nextFiles.size > PROJECT_LIMITS.maxFiles) {
      throw new VfsLimitError(`Project exceeds ${PROJECT_LIMITS.maxFiles} files`)
    }
    let total = 0
    for (const value of nextFiles.values()) {
      total += byteLength(value)
      if (total > PROJECT_LIMITS.maxTotalBytes) {
        throw new VfsLimitError(`Project exceeds ${PROJECT_LIMITS.maxTotalBytes} total bytes`)
      }
    }

    this.ensureParentDirectories(normalized)
    this.files.set(normalized, content)
  }

  mkdir(path: string): void {
    const normalized = normalizeProjectPath(path)
    if (this.files.has(normalized)) {
      throw new PathError(`Cannot create directory over file: ${normalized}`)
    }
    this.ensureParentDirectories(normalized)
    this.directories.add(normalized)
  }

  delete(path: string): void {
    const normalized = normalizeProjectPath(path)
    if (this.files.has(normalized)) {
      this.files.delete(normalized)
      return
    }
    if (!this.directories.has(normalized) || normalized === '/') {
      throw new PathError(`Nothing to delete at ${normalized}`)
    }
    const prefix = normalized === '/' ? '/' : `${normalized}/`
    for (const filePath of [...this.files.keys()]) {
      if (filePath.startsWith(prefix)) this.files.delete(filePath)
    }
    for (const dir of [...this.directories]) {
      if (dir === normalized || dir.startsWith(prefix)) this.directories.delete(dir)
    }
  }

  rename(from: string, to: string): void {
    const source = normalizeProjectPath(from)
    const target = normalizeProjectPath(to)
    if (this.files.has(source)) {
      const content = this.readFile(source)
      this.delete(source)
      this.writeFile(target, content)
      return
    }
    throw new PathError(`Cannot rename missing path: ${source}`)
  }

  toSnapshot(meta: Omit<ProjectSnapshot, 'schemaVersion' | 'files' | 'updatedAt'> & { updatedAt?: string }): ProjectSnapshot {
    return {
      schemaVersion: PROJECT_LIMITS.schemaVersion,
      projectId: meta.projectId,
      contentRevision: meta.contentRevision,
      files: this.listFiles(),
      openPaths: meta.openPaths.map(normalizeProjectPath),
      activePath: normalizeProjectPath(meta.activePath),
      updatedAt: meta.updatedAt ?? new Date().toISOString(),
    }
  }

  private ensureParentDirectories(filePath: string): void {
    let current = dirname(filePath)
    const stack: string[] = []
    while (current !== '/') {
      stack.push(current)
      current = dirname(current)
    }
    for (const dir of stack.reverse()) {
      if (this.files.has(dir)) {
        throw new PathError(`Cannot create directory under file: ${dir}`)
      }
      this.directories.add(dir)
    }
    this.directories.add('/')
  }
}

export function validateProjectFiles(files: ProjectFileEntry[]): void {
  if (files.length > PROJECT_LIMITS.maxFiles) {
    throw new VfsLimitError(`Project exceeds ${PROJECT_LIMITS.maxFiles} files`)
  }
  let total = 0
  const seen = new Set<string>()
  for (const file of files) {
    const path = normalizeProjectPath(file.path)
    if (seen.has(path)) throw new PathError(`Duplicate path: ${path}`)
    seen.add(path)
    if (basename(path).length === 0) throw new PathError(`Invalid file path: ${path}`)
    const size = byteLength(file.content)
    if (size > PROJECT_LIMITS.maxBytesPerFile) {
      throw new VfsLimitError(`File exceeds ${PROJECT_LIMITS.maxBytesPerFile} bytes: ${path}`)
    }
    total += size
    if (total > PROJECT_LIMITS.maxTotalBytes) {
      throw new VfsLimitError(`Project exceeds ${PROJECT_LIMITS.maxTotalBytes} total bytes`)
    }
  }
}
