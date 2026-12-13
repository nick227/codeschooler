import { randomBytes, randomUUID } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import type { FastifyInstance } from 'fastify'
import { db } from '@code-trainer/db'
import { buildApp } from '../app'
import { makeDocx, makePdf } from './testFiles'

// Résumé uploads start the extraction worker; under the full parallel suite that can exceed the 5 s default.
vi.setConfig({ testTimeout: 20_000 })

let app: FastifyInstance
const users: string[] = []

async function signedIn() {
  const user = await db.user.create({ data: { email: `resume-${randomUUID()}@test.local`, passwordHash: 'x', displayName: 'Résumé test' } })
  users.push(user.id)
  const token = randomBytes(24).toString('hex')
  await db.session.create({ data: { token, userId: user.id, expiresAt: new Date(Date.now() + 3600_000) } })
  return { userId: user.id, headers: { authorization: `Bearer ${token}` } }
}

const upload = (headers: Record<string, string>, filename: string, bytes: Buffer, contentType = '') =>
  app.inject({ method: 'PUT', url: '/resume', headers, payload: { filename, contentType, data: bytes.toString('base64') } })

const resumeLines = ['Sam Candidate', 'Backend Engineer at Example Logistics, 2020 to 2024', 'Built a shipment tracking API in Node.js serving 2 million requests a day']

beforeAll(async () => { app = await buildApp({ docs: false }) })
afterAll(async () => {
  await db.session.deleteMany({ where: { userId: { in: users } } })
  await db.user.deleteMany({ where: { id: { in: users } } })
  await app.close()
})

describe('résumé routes (A05)', () => {
  it('require sign-in', async () => {
    expect((await app.inject({ method: 'GET', url: '/resume' })).statusCode).toBe(401)
    expect((await app.inject({ method: 'PUT', url: '/resume', payload: { filename: 'a.txt', data: '' } })).statusCode).toBe(401)
    expect((await app.inject({ method: 'DELETE', url: '/resume' })).statusCode).toBe(401)
  })

  it('stores extracted text and metadata, never the file, and makes no AI request', async () => {
    const { userId, headers } = await signedIn()
    expect((await app.inject({ method: 'GET', url: '/resume', headers })).json()).toEqual({ data: null })
    const response = await upload(headers, 'C:\\Users\\sam\\My CV.pdf', makePdf([resumeLines]), 'application/pdf')
    expect(response.statusCode).toBe(200)
    expect(response.json().data).toMatchObject({ filename: 'My CV.pdf', kind: 'pdf', pages: 1, version: 1 })
    expect(JSON.stringify(response.json())).not.toContain('shipment tracking')
    const row = await db.resume.findUniqueOrThrow({ where: { userId } })
    expect(row.text).toContain('shipment tracking API')
    expect(row.sha256).toMatch(/^[0-9a-f]{64}$/)
    expect(await db.aiRequest.count({ where: { userId } })).toBe(0)
  })

  it('keeps one résumé per account and bumps the version only when the file changes', async () => {
    const { userId, headers } = await signedIn()
    const docx = makeDocx(resumeLines)
    await upload(headers, 'cv.docx', docx)
    expect((await upload(headers, 'cv.docx', docx)).json().data.version).toBe(1)
    await db.resume.update({ where: { userId }, data: { edits: { 'fact-1': { dismissed: true } } } })
    const replaced = await upload(headers, 'cv.txt', Buffer.from(resumeLines.join('\n') + '\nNow at Example Rail'), 'text/plain')
    expect(replaced.json().data).toMatchObject({ kind: 'txt', version: 2 })
    expect(await db.resume.count({ where: { userId } })).toBe(1)
    expect((await db.resume.findUniqueOrThrow({ where: { userId } })).edits).toBeNull()
  })

  it('rejects mismatched, oversized and malformed uploads without storing anything', async () => {
    const { userId, headers } = await signedIn()
    expect((await upload(headers, 'cv.pdf', Buffer.from(resumeLines.join('\n')))).statusCode).toBe(400)
    expect((await upload(headers, 'cv.txt', Buffer.alloc(2 * 1024 * 1024 + 10, 0x41))).statusCode).toBe(413)
    const malformed = await app.inject({ method: 'PUT', url: '/resume', headers, payload: { filename: 'cv.txt', data: '%%%not base64%%%' } })
    expect(malformed.statusCode).toBe(400)
    expect(await db.resume.count({ where: { userId } })).toBe(0)
  })

  it('scopes every route to the owner and deletes derived AI results with the résumé', async () => {
    const owner = await signedIn()
    const other = await signedIn()
    await upload(owner.headers, 'cv.txt', Buffer.from(resumeLines.join('\n')))
    expect((await app.inject({ method: 'GET', url: '/resume', headers: other.headers })).json()).toEqual({ data: null })
    await app.inject({ method: 'DELETE', url: '/resume', headers: other.headers })
    expect(await db.resume.count({ where: { userId: owner.userId } })).toBe(1)

    await db.aiResult.createMany({ data: [
      { userId: owner.userId, feature: 'resume-analysis', evidenceKey: 'k1', status: 'ready', output: {} },
      { userId: owner.userId, feature: 'interview-assessment', evidenceKey: 'k2', status: 'ready', output: {} },
    ] })
    expect((await app.inject({ method: 'DELETE', url: '/resume', headers: owner.headers })).statusCode).toBe(204)
    expect(await db.resume.count({ where: { userId: owner.userId } })).toBe(0)
    expect(await db.aiResult.findMany({ where: { userId: owner.userId }, select: { feature: true } })).toEqual([{ feature: 'interview-assessment' }])
  })
})

describe('résumé privacy', () => {
  it('never lets a database error carry résumé text', async () => {
    const { ResumeService } = await import('./ResumeService')
    const service = new ResumeService()
    const original = db.resume.create
    ;(db.resume as { create: unknown }).create = () => Promise.reject(Object.assign(new Error('Invalid invocation: text: "Sam Candidate shipment tracking"'), { code: 'P2000' }))
    try {
      const { userId } = await signedIn()
      const error = (await service.upload(userId, { filename: 'cv.txt', data: Buffer.from(resumeLines.join('\n')).toString('base64') }).catch((cause: Error) => cause)) as Error & { statusCode: number }
      expect(error.statusCode).toBe(500)
      expect(`${error.message} ${error.stack} ${JSON.stringify(error)}`).not.toMatch(/shipment|Candidate/)
    } finally {
      ;(db.resume as { create: unknown }).create = original
    }
  })
})
