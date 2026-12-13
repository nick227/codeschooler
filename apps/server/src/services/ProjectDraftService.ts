import { db, Prisma } from '@code-trainer/db'
import { getProject } from '@code-trainer/learning-engine'
import { assertLearnerFiles, normalizeProjectPath, PROJECT_LIMITS, type ProjectSnapshot } from '@code-trainer/project-runtime'

const MAX_SNAPSHOT_JSON_BYTES = 260_000

export interface ProjectDraftRecord {
  projectId: string
  version: number
  snapshot: ProjectSnapshot
  updatedAt: string
}

/**
 * Authenticated multi-file project drafts. One row per (user, project) with
 * optimistic concurrency: a PUT must name the version it replaces, so a stale
 * tab or device can never silently overwrite newer work.
 */
export class ProjectDraftService {
  async get(userId: string, projectId: string): Promise<ProjectDraftRecord | null> {
    const row = await db.projectDraft.findUnique({ where: { userId_projectId: { userId, projectId } } })
    return row ? toRecord(row) : null
  }

  async put(userId: string, projectId: string, snapshot: ProjectSnapshot, baseVersion: number | null): Promise<ProjectDraftRecord> {
    validateSnapshot(projectId, snapshot)
    const data = {
      schemaVersion: snapshot.schemaVersion,
      contentRevision: snapshot.contentRevision,
      snapshot: snapshot as unknown as Prisma.InputJsonValue,
      clientUpdatedAt: new Date(snapshot.updatedAt),
    }
    if (baseVersion === null) {
      try {
        return toRecord(await db.projectDraft.create({ data: { userId, projectId, version: 1, ...data } }))
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
          throw { statusCode: 409, message: 'A newer project draft already exists on your account' }
        }
        throw error
      }
    }
    const updated = await db.projectDraft.updateMany({
      where: { userId, projectId, version: baseVersion },
      data: { ...data, version: { increment: 1 } },
    })
    if (updated.count !== 1) throw { statusCode: 409, message: 'This project was saved from another tab or device' }
    const row = await db.projectDraft.findUniqueOrThrow({ where: { userId_projectId: { userId, projectId } } })
    return toRecord(row)
  }
}

export function validateSnapshot(projectId: string, snapshot: ProjectSnapshot): void {
  const project = getProject(projectId)
  if (!project?.application) throw { statusCode: 404, message: 'Project not found' }
  const fail = (message: string) => {
    throw { statusCode: 400, message }
  }
  if (snapshot.schemaVersion !== PROJECT_LIMITS.schemaVersion) fail('Unsupported project draft schemaVersion')
  if (snapshot.projectId !== projectId) fail('Snapshot projectId does not match the URL')
  if (Number.isNaN(Date.parse(snapshot.updatedAt))) fail('Snapshot updatedAt must be an ISO date')
  if (Buffer.byteLength(JSON.stringify(snapshot), 'utf8') > MAX_SNAPSHOT_JSON_BYTES) fail('Project draft is too large')
  try {
    assertLearnerFiles(snapshot.files)
    const paths = new Set(snapshot.files.map((file) => normalizeProjectPath(file.path)))
    for (const dir of snapshot.directories ?? []) normalizeProjectPath(dir)
    for (const path of snapshot.openPaths) {
      if (!paths.has(normalizeProjectPath(path))) fail(`Open tab ${path} is not a project file`)
    }
    if (snapshot.files.length > 0 && !paths.has(normalizeProjectPath(snapshot.activePath))) fail('Active file is not a project file')
  } catch (error) {
    if (error && typeof error === 'object' && 'statusCode' in error) throw error
    fail(error instanceof Error ? error.message : 'Invalid project draft')
  }
}

function toRecord(row: { projectId: string; version: number; snapshot: unknown; clientUpdatedAt: Date }): ProjectDraftRecord {
  return {
    projectId: row.projectId,
    version: row.version,
    snapshot: row.snapshot as ProjectSnapshot,
    updatedAt: row.clientUpdatedAt.toISOString(),
  }
}
