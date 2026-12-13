import { describe, expect, it } from 'vitest'
import { detectResumeKind, extractResumeText, normalizeResumeText, RESUME_MAX_CHARS, RESUME_MAX_PAGES } from './extract'
import { makeDocx, makePdf } from './testFiles'

const lines = ['Alex Example', 'Senior Software Engineer at Acme Payments, 2021 to present', 'Led a checkout rewrite in TypeScript and Node.js']

describe('résumé validation', () => {
  it('accepts a type only when bytes, extension and MIME type agree', () => {
    expect(detectResumeKind('cv.pdf', 'application/pdf', makePdf([lines]))).toBe('pdf')
    expect(detectResumeKind('cv.docx', '', makeDocx(lines))).toBe('docx')
    expect(detectResumeKind('cv.txt', 'text/plain; charset=utf-8', Buffer.from(lines.join('\n')))).toBe('txt')
    expect(() => detectResumeKind('cv.pdf', 'application/pdf', Buffer.from(lines.join('\n')))).toThrow(/don't match/)
    expect(() => detectResumeKind('cv.txt', 'text/plain', makePdf([lines]))).toThrow(/don't match/)
    expect(() => detectResumeKind('cv.pdf', 'text/html', makePdf([lines]))).toThrow(/type/)
    expect(() => detectResumeKind('cv.exe', '', Buffer.from('MZ'))).toThrow(/PDF, Word/)
    expect(() => detectResumeKind('cv.txt', 'text/plain', Buffer.from([0x41, 0x00, 0x42]))).toThrow(/don't match/)
  })

  it('rejects a ZIP that is not a Word document, empty files and files over 2 MB', () => {
    const zip = makeDocx(lines)
    const notWord = Buffer.from(zip.toString('latin1').replace(/word\/document\.xml/g, 'xl/workbook.xmlxx'), 'latin1')
    expect(() => detectResumeKind('cv.docx', '', notWord)).toThrow(/don't match/)
    expect(() => detectResumeKind('cv.txt', '', Buffer.alloc(0))).toThrow(/empty/)
    expect(() => detectResumeKind('cv.txt', '', Buffer.alloc(2 * 1024 * 1024 + 1, 0x41))).toThrow(expect.objectContaining({ statusCode: 413 }))
  })

  it('normalizes whitespace and control characters and caps the length', () => {
    expect(normalizeResumeText('  A\t\tB \u0007\r\n\n\n\nC  ')).toBe('A B\n\nC')
    expect(normalizeResumeText('x'.repeat(RESUME_MAX_CHARS + 50))).toHaveLength(RESUME_MAX_CHARS)
  })
})

describe('résumé extraction (worker thread)', () => {
  it('extracts PDF text and page count', async () => {
    const result = await extractResumeText(makePdf([lines, ['Education: BSc Computer Science']]), 'pdf')
    expect(result.pages).toBe(2)
    expect(result.text).toContain('checkout rewrite in TypeScript')
    expect(result.text).toContain('BSc Computer Science')
  })

  it('extracts DOCX and text files', async () => {
    expect((await extractResumeText(makeDocx(lines), 'docx')).text).toContain('Acme Payments')
    expect((await extractResumeText(Buffer.from(lines.join('\n')), 'txt')).text).toContain('Node.js')
  })

  it('refuses long PDFs, image-only files, corrupt files and slow parses without echoing content', async () => {
    const many = Array.from({ length: RESUME_MAX_PAGES + 1 }, (_, index) => [`Page ${index}`])
    await expect(extractResumeText(makePdf(many), 'pdf')).rejects.toThrow(/up to 12 pages/)
    await expect(extractResumeText(makePdf([[]]), 'pdf')).rejects.toThrow(/No text was found/)
    const corrupt = Buffer.concat([Buffer.from('%PDF-1.4\nSECRET-CONTENT '), Buffer.alloc(200, 0x20)])
    const error = (await extractResumeText(corrupt, 'pdf').catch((cause: Error) => cause)) as Error
    expect(error.message).not.toMatch(/SECRET/)
    await expect(extractResumeText(makeDocx(lines), 'docx', 1)).rejects.toThrow(/too long/)
  })
})
