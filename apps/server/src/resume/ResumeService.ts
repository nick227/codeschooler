/**
 * One private résumé per account (docs/27 §6). Stores extracted text and
 * metadata only. Every method is scoped by the signed-in user's id; no
 * route takes a résumé id, so one account can never address another's.
 * Résumé text is never logged, and uploading never calls AI.
 */
import { redactSnapshot, type InterviewPlan } from '@code-trainer/learning-engine'
import { createHash } from 'node:crypto'
import { db, Prisma } from '@code-trainer/db'
import { aiGateway } from '../ai'
import { detectResumeKind, extractResumeText, RESUME_MAX_BYTES, type ResumeKind } from './extract'

export interface ResumeInfo {
  filename: string
  kind: ResumeKind
  sizeBytes: number
  pages?: number
  characters: number
  version: number
  uploadedAt: string
}

const toInfo = (row: { filename: string; kind: string; sizeBytes: number; pages: number | null; text: string; version: number; updatedAt: Date }): ResumeInfo => ({
  filename: row.filename,
  kind: row.kind as ResumeKind,
  sizeBytes: row.sizeBytes,
  ...(row.pages ? { pages: row.pages } : {}),
  characters: row.text.length,
  version: row.version,
  uploadedAt: row.updatedAt.toISOString(),
})

/** Keeps a display name only: no path, no control characters, bounded length. */
export function safeFilename(name: string): string {
  // eslint-disable-next-line no-control-regex
  const base = name.split(/[\\/]/).pop()!.replace(/[\u0000-\u001F\u007F]/g, '').trim()
  return (base || 'resume').slice(-120)
}

const BASE64 = /^[A-Za-z0-9+/]*={0,2}$/

/**
 * Database errors can quote the query arguments, which would put résumé text
 * into the server log. Only the error code survives.
 */
function sanitized(error: unknown): never {
  const code = (error as { code?: unknown })?.code
  throw Object.assign(new Error('The résumé could not be saved.'), { statusCode: code === 'P2002' ? 409 : 500, ...(typeof code === 'string' ? { dbCode: code } : {}) })
}

export class ResumeService {
  async get(userId: string): Promise<ResumeInfo | null> {
    const row = await db.resume.findUnique({ where: { userId } })
    return row ? toInfo(row) : null
  }

  /** The extracted text, for the owner only (redaction preview, A06). */
  async text(userId: string): Promise<{ text: string; version: number; sha256: string } | null> {
    const row = await db.resume.findUnique({ where: { userId }, select: { text: true, version: true, sha256: true } })
    return row
  }

  async upload(userId: string, input: { filename: string; contentType?: string; data: string }): Promise<ResumeInfo> {
    const encoded = input.data.replace(/\s+/g, '')
    if (encoded.length > Math.ceil(RESUME_MAX_BYTES / 3) * 4) throw Object.assign(new Error('Résumés can be up to 2 MB.'), { statusCode: 413, code: 'file-too-large' })
    if (!BASE64.test(encoded)) throw Object.assign(new Error('The upload is malformed.'), { statusCode: 400, code: 'invalid-file' })
    const bytes = Buffer.from(encoded, 'base64')
    const filename = safeFilename(input.filename)
    const kind = detectResumeKind(filename, input.contentType ?? '', bytes)
    const { text, pages } = await extractResumeText(bytes, kind)
    const sha256 = createHash('sha256').update(bytes).digest('hex')
    const existing = await db.resume.findUnique({ where: { userId }, select: { sha256: true, version: true } })
    const data = { filename, kind, sizeBytes: bytes.length, sha256, pages: pages ?? null, text }
    // A different file is a new version: earlier findings and corrections no longer apply.
    const changed = Boolean(existing && existing.sha256 !== sha256)
    const row = await (existing
      ? db.resume.update({ where: { userId }, data: { ...data, ...(changed ? { version: existing.version + 1, edits: Prisma.DbNull } : {}) } })
      : db.resume.create({ data: { userId, ...data } })
    ).catch(sanitized)
    // A consultation belongs to the résumé it discussed.
    if (changed) await db.resumeConsultation.deleteMany({ where: { userId } })
    return toInfo(row)
  }

  /**
   * Deletes the résumé and everything derived from it (docs/27 §6.5): its
   * analyses, summaries and consultation. A07 extends this to résumé-informed
   * interview context. AiRequest accounting rows hold no
   * content and are kept.
   */
  async delete(userId: string): Promise<void> {
    await redactInterviewSnapshots(userId)
    await db.resumeConsultation.deleteMany({ where: { userId } })
    await db.resume.deleteMany({ where: { userId } })
    await aiGateway().forget(userId, ['resume-analysis', 'consultation-summary'])
  }
}

/**
 * Deleting the résumé (docs/27 §7.4): résumé-informed interviews keep the
 * candidate's own answers and scores, but the questions, opening line and
 * quoted evidence built from the résumé are replaced, in the plan snapshot
 * and in the transcript.
 */
async function redactInterviewSnapshots(userId: string) {
  const sessions = await db.interviewSession.findMany({ where: { userId }, select: { id: true, plan: true, transcript: true } })
  for (const session of sessions) {
    const plan = session.plan as unknown as InterviewPlan
    if (!plan.personal || plan.personal.removed) continue
    const sensitive = [plan.personal.intro, ...plan.personal.questions.flatMap((question) => [question.text, question.evidence])].filter((text) => text.length > 0)
    const removed = redactSnapshot(plan.personal)
    const transcript = (session.transcript as Array<{ text?: string }> | null ?? []).map((entry) => (
      typeof entry.text === 'string' && sensitive.some((text) => entry.text!.includes(text)) ? { ...entry, text: removed.intro } : entry
    ))
    await db.interviewSession.update({ where: { id: session.id }, data: { plan: { ...plan, personal: removed } as never, transcript: transcript as never } })
  }
}

export const resumes = new ResumeService()
