/**
 * Résumé file validation and text extraction (docs/27 §6.2).
 *
 * Files are untrusted. Type is decided by magic bytes, which must agree with
 * the extension and declared MIME type. Parsing runs in a short-lived worker
 * thread with memory limits and a hard time limit, so a hostile file can
 * neither hang nor exhaust the API process. Only normalized text leaves the
 * worker; the bytes are discarded by the caller.
 */
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { Worker } from 'node:worker_threads'

export const RESUME_MAX_BYTES = 2 * 1024 * 1024
export const RESUME_MAX_PAGES = 12
export const RESUME_MAX_CHARS = 30_000
export const RESUME_EXTRACT_TIMEOUT_MS = 10_000
const MIN_TEXT_CHARS = 40

export type ResumeKind = 'pdf' | 'docx' | 'txt'

const MIME: Record<ResumeKind, string[]> = {
  pdf: ['application/pdf'],
  docx: ['application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  txt: ['text/plain'],
}
const EXTENSION: Record<string, ResumeKind> = { pdf: 'pdf', docx: 'docx', txt: 'txt' }

/** Thrown objects follow the services' convention; app.ts maps statusCode and kebab-case code. */
const httpError = (statusCode: number, message: string, code: string) => Object.assign(new Error(message), { statusCode, code })
const invalid = (message: string) => httpError(400, message, 'invalid-file')

/** Decides the file kind from its bytes, and requires the name and MIME type to agree. */
export function detectResumeKind(filename: string, contentType: string, bytes: Buffer): ResumeKind {
  if (bytes.length === 0) throw invalid('The file is empty.')
  if (bytes.length > RESUME_MAX_BYTES) throw httpError(413, 'Résumés can be up to 2 MB.', 'file-too-large')
  const extension = EXTENSION[filename.toLowerCase().split('.').pop() ?? '']
  if (!extension) throw invalid('Upload a PDF, Word (.docx) or plain text file.')
  const kind = sniff(bytes)
  if (!kind || kind !== extension) throw invalid('The file contents don\'t match its type.')
  const mime = contentType.split(';')[0]!.trim().toLowerCase()
  // Browsers sometimes send an empty or generic type; a specific wrong one is rejected.
  if (mime && mime !== 'application/octet-stream' && !MIME[kind].includes(mime)) throw invalid('The file type doesn\'t match its contents.')
  return kind
}

function sniff(bytes: Buffer): ResumeKind | undefined {
  if (bytes.subarray(0, 5).toString('latin1') === '%PDF-') return 'pdf'
  if (bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04) {
    return bytes.includes(Buffer.from('word/document.xml')) ? 'docx' : undefined
  }
  if (bytes.includes(0)) return undefined
  const text = bytes.toString('utf8')
  return text.includes('�') ? undefined : 'txt'
}

/** Collapses whitespace, keeps line structure, drops control characters and caps the length. */
export function normalizeResumeText(raw: string): string {
  return raw
    .normalize('NFKC')
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, ' ')
    .split(/\r?\n/)
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter((line, index, lines) => line || (index > 0 && lines[index - 1]))
    .join('\n')
    .trim()
    .slice(0, RESUME_MAX_CHARS)
}

// The worker is inline so it runs the same under tsx, vitest and the bundle.
// It receives absolute paths to the parsers rather than resolving them itself.
const WORKER_SOURCE = `
const { parentPort, workerData } = require('node:worker_threads')
const { pathToFileURL } = require('node:url')
;(async () => {
  try {
    const { kind, bytes, maxPages, paths } = workerData
    const data = Buffer.from(bytes)
    if (kind === 'txt') return parentPort.postMessage({ ok: true, text: data.toString('utf8') })
    if (kind === 'docx') {
      const mammoth = require(paths.mammoth)
      const result = await mammoth.extractRawText({ buffer: data })
      return parentPort.postMessage({ ok: true, text: result.value })
    }
    const { getDocumentProxy, extractText } = await import(pathToFileURL(paths.unpdf).href)
    const pdf = await getDocumentProxy(new Uint8Array(data), { isEvalSupported: false })
    if (pdf.numPages > maxPages) return parentPort.postMessage({ ok: false, reason: 'pages', pages: pdf.numPages })
    const { text } = await extractText(pdf, { mergePages: true })
    parentPort.postMessage({ ok: true, text, pages: pdf.numPages })
  } catch (error) {
    // Never echo parser messages: they can contain document content.
    parentPort.postMessage({ ok: false, reason: 'parse' })
  }
})()
`

let parserPaths: { unpdf: string; mammoth: string } | undefined
function parsers() {
  if (!parserPaths) {
    const require = createRequire(join(__dirname, 'extract.js'))
    parserPaths = { unpdf: require.resolve('unpdf'), mammoth: require.resolve('mammoth') }
  }
  return parserPaths
}

export interface ExtractedResume { text: string; pages?: number }

export function extractResumeText(bytes: Buffer, kind: ResumeKind, timeoutMs = RESUME_EXTRACT_TIMEOUT_MS): Promise<ExtractedResume> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(WORKER_SOURCE, {
      eval: true,
      workerData: { kind, bytes: new Uint8Array(bytes), maxPages: RESUME_MAX_PAGES, paths: parsers() },
      resourceLimits: { maxOldGenerationSizeMb: 192, maxYoungGenerationSizeMb: 32, stackSizeMb: 4 },
      stdout: true,
      stderr: true,
    })
    let settled = false
    const finish = (fn: () => void) => { if (!settled) { settled = true; clearTimeout(timer); void worker.terminate(); fn() } }
    const timer = setTimeout(() => finish(() => reject(invalid('The file took too long to read. Try a simpler PDF or a .docx file.'))), timeoutMs)
    worker.on('message', (message: { ok: boolean; text?: string; pages?: number; reason?: string }) => finish(() => {
      if (!message.ok) {
        return reject(message.reason === 'pages' ? invalid(`Résumés can be up to ${RESUME_MAX_PAGES} pages.`) : invalid('The file couldn\'t be read. Try exporting it again as PDF or .docx.'))
      }
      const text = normalizeResumeText(message.text ?? '')
      if (text.length < MIN_TEXT_CHARS) return reject(invalid('No text was found. Scanned images aren\'t supported; upload a PDF with selectable text or a .docx file.'))
      resolve({ text, ...(message.pages ? { pages: message.pages } : {}) })
    }))
    worker.on('error', () => finish(() => reject(invalid('The file couldn\'t be read. Try exporting it again as PDF or .docx.'))))
    worker.on('exit', () => finish(() => reject(invalid('The file couldn\'t be read.'))))
  })
}
