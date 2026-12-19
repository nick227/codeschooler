import { execFileSync, spawn, type ChildProcess } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import net from 'node:net'
import { resolve } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { db } from '@code-trainer/db'
import { cumulativeSolutionFiles, getChallenge, getProject } from '@code-trainer/learning-engine'

const serverDir = resolve(__dirname, '..')

async function getFreePort(): Promise<number> {
  return new Promise((resolvePort, reject) => {
    const server = net.createServer()
    server.unref()
    server.on('error', reject)
    server.listen(0, '127.0.0.1', () => {
      const address = server.address()
      if (!address || typeof address === 'string') {
        server.close()
        reject(new Error('Failed to allocate free port'))
        return
      }
      const { port } = address
      server.close((err) => (err ? reject(err) : resolvePort(port)))
    })
  })
}

async function waitForHealth(baseUrl: string, child: ChildProcess, logs: () => string) {
  const started = Date.now()
  const deadline = started + 15_000
  let attempts = 0
  let lastProbe = 'not attempted'
  let spawnError: Error | undefined
  const onError = (error: Error) => { spawnError = error }
  child.on('error', onError)
  const diagnostic = () => {
    const output = logs().trim()
    return `elapsed=${Date.now() - started}ms, pid=${child.pid ?? 'unavailable'}, attempts=${attempts}, last probe=${lastProbe}\n` +
      (output || '(no child process output)')
  }
  try {
    while (Date.now() < deadline) {
      if (spawnError) {
        throw new Error(`Built server failed to spawn: ${spawnError.message}\n${diagnostic()}`)
      }
      if (child.exitCode !== null || child.signalCode !== null) {
        throw new Error(`Built server exited early (code=${child.exitCode}, signal=${child.signalCode}):\n${diagnostic()}`)
      }
      attempts++
      try {
        const res = await fetch(`${baseUrl}/health`, {
          signal: AbortSignal.timeout(Math.max(1, Math.min(1000, deadline - Date.now()))),
        })
        lastProbe = `HTTP ${res.status}`
        await res.body?.cancel()
        if (res.ok && Date.now() <= deadline) return
      } catch (error) {
        lastProbe = error instanceof Error
          ? `${error.name}: ${error.message}${error.cause ? ` (${String(error.cause)})` : ''}`
          : String(error)
      }
      const remaining = deadline - Date.now()
      if (remaining > 0) await new Promise((r) => setTimeout(r, Math.min(150, remaining)))
    }
    throw new Error(`Built server did not become healthy within 15s:\n${diagnostic()}`)
  } finally {
    child.off('error', onError)
  }
}

describe('built production server authoritative submissions', () => {
  let child: ChildProcess | undefined
  let baseUrl = ''
  let authCookie = ''
  let userId = ''
  const logChunks: string[] = []
  const logs = () => logChunks.join('')

  async function apiJson<T>(path: string, init: RequestInit = {}): Promise<{ status: number; body: T; headers: Headers }> {
    const headers = new Headers(init.headers)
    if (authCookie) headers.set('cookie', authCookie)
    if (init.body !== undefined && !headers.has('content-type')) {
      headers.set('content-type', 'application/json')
    }
    const res = await fetch(`${baseUrl}${path}`, { ...init, headers })
    const text = await res.text()
    let body: T
    try {
      body = (text ? JSON.parse(text) : {}) as T
    } catch {
      throw new Error(`Non-JSON response (${res.status}) from ${path}: ${text}\nServer logs:\n${logs()}`)
    }
    return { status: res.status, body, headers: res.headers }
  }

  beforeAll(async () => {
    execFileSync('pnpm', ['run', 'bundle'], { cwd: serverDir, stdio: 'pipe' })
    // The standalone validation CLI must never be pulled into the server entry point.
    expect(readFileSync(resolve(serverDir, 'dist/index.js'), 'utf8')).not.toContain('Content valid')
    const port = await getFreePort()
    baseUrl = `http://127.0.0.1:${port}`

    child = spawn(process.execPath, ['dist/index.js'], {
      cwd: serverDir,
      env: { ...process.env, PORT: String(port), NODE_ENV: 'production' },
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    child.stdout?.on('data', (chunk: Buffer) => logChunks.push(chunk.toString('utf8')))
    child.stderr?.on('data', (chunk: Buffer) => logChunks.push(chunk.toString('utf8')))

    await waitForHealth(baseUrl, child, logs)

    const registered = await apiJson<{ data: { id: string } }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        email: `built-server-${randomUUID()}@example.test`,
        password: 'BuiltServerPassword1!',
        displayName: 'Built Server Test',
        username: `built-${randomUUID().slice(0, 8)}`,
      }),
    })
    expect(registered.status, logs()).toBe(201)
    userId = registered.body.data.id

    const setCookie = registered.headers.getSetCookie?.()[0] ?? registered.headers.get('set-cookie')
    expect(setCookie).toBeTruthy()
    authCookie = setCookie!.split(';')[0]!
  }, 30_000)

  afterAll(async () => {
    if (child && child.exitCode === null) {
      await new Promise<void>((resolveExit) => {
        const timer = setTimeout(() => {
          child?.kill('SIGKILL')
          resolveExit()
        }, 5_000)
        child!.once('exit', () => {
          clearTimeout(timer)
          resolveExit()
        })
        child!.kill('SIGTERM')
      })
    }
    if (userId) {
      await db.interviewSession.deleteMany({ where: { userId } })
      await db.learningEvidence.deleteMany({ where: { userId } })
      await db.xPEvent.deleteMany({ where: { userId } })
      await db.masteryRecord.deleteMany({ where: { userId } })
      await db.progress.deleteMany({ where: { userId } })
      await db.attempt.deleteMany({ where: { userId } })
      await db.session.deleteMany({ where: { userId } })
      await db.user.deleteMany({ where: { id: userId } })
    }
  })

  it('evaluates signed-in interview live coding answers authoritatively (passing and failing)', async () => {
    const created = await apiJson<{
      data: {
        session: { id: string }
        script: { steps: Array<{ item: { id: string; format: string; challenge?: { id: string } } }> }
      }
    }>('/interview/sessions', {
      method: 'POST',
      body: JSON.stringify({
        blueprintId: 'interview-frontend-javascript',
        seniority: 'mid',
        length: 'short',
        mode: 'guided',
        hints: true,
      }),
    })
    expect(created.status, logs()).toBe(201)
    const codingStep = created.body.data.script.steps.find((step) => step.item.format === 'coding')
    expect(codingStep?.item.challenge?.id).toBeTruthy()

    const challenge = getChallenge(codingStep!.item.challenge!.id)!
    const accepted = challenge.authoring.acceptedSolutions[0]!.source
    const passRes = await apiJson<{
      data: { result: string; evaluatedBy: string; detail: { checksPassed: number; checksTotal: number } }
    }>(`/interview/sessions/${created.body.data.session.id}/responses`, {
      method: 'POST',
      body: JSON.stringify({
        itemId: codingStep!.item.id,
        answer: { source: accepted },
        hintsUsed: 0,
        durationMs: 1200,
        skipped: false,
      }),
    })
    expect(passRes.status, logs()).toBe(201)
    expect(passRes.body.data.result).toBe('correct')
    expect(passRes.body.data.evaluatedBy).toBe('authoritative')
    expect(passRes.body.data.detail.checksPassed).toBe(passRes.body.data.detail.checksTotal)

    const secondSession = await apiJson<{
      data: {
        session: { id: string }
        script: { steps: Array<{ item: { id: string; format: string; challenge?: { id: string } } }> }
      }
    }>('/interview/sessions', {
      method: 'POST',
      body: JSON.stringify({
        blueprintId: 'interview-frontend-javascript',
        seniority: 'mid',
        length: 'short',
        mode: 'mock',
        hints: true,
      }),
    })
    expect(secondSession.status, logs()).toBe(201)
    const secondCoding = secondSession.body.data.script.steps.find((step) => step.item.format === 'coding')!
    const secondChallenge = getChallenge(secondCoding.item.challenge!.id)!
    const rejected = secondChallenge.authoring.rejectedSolutions[0]?.source ?? 'function nope() {}'

    const failRes = await apiJson<{
      data: { result: string; evaluatedBy: string }
    }>(`/interview/sessions/${secondSession.body.data.session.id}/responses`, {
      method: 'POST',
      body: JSON.stringify({
        itemId: secondCoding.item.id,
        answer: { source: rejected },
        hintsUsed: 0,
        durationMs: 900,
        skipped: false,
      }),
    })
    expect(failRes.status, logs()).toBe(201)
    expect(failRes.body.data.result).not.toBe('correct')
    expect(failRes.body.data.evaluatedBy).toBe('authoritative')
  }, 30_000)

  it('evaluates signed-in Learn coding submissions authoritatively', async () => {
    const challenge = getChallenge('js-array-filter-evens-121')!
    const source = challenge.authoring.acceptedSolutions[0]!.source
    const res = await apiJson<{
      data: {
        attempt: { passed: boolean; checksPassed: number; checksTotal: number }
        authoritative: { complete: boolean; checksPassed: number; checksTotal: number }
      }
    }>('/attempts', {
      method: 'POST',
      body: JSON.stringify({
        clientAttemptId: randomUUID(),
        challengeId: challenge.id,
        source,
        lastSuccessfulRunSource: source,
        hintsUsed: 0,
        durationMs: 1000,
      }),
    })
    expect(res.status, logs()).toBe(201)
    expect(res.body.data.attempt.passed).toBe(true)
    expect(res.body.data.authoritative.complete).toBe(true)
    expect(res.body.data.authoritative.checksPassed).toBe(res.body.data.authoritative.checksTotal)
  }, 30_000)

  it('evaluates signed-in Projects milestone submissions authoritatively', async () => {
    const project = getProject('js-project-tip-calculator')!
    const receiptIndex = project.milestones.findIndex((milestone) => milestone.challenge.id === 'js-project-tip-receipt-004')
    expect(receiptIndex).toBeGreaterThanOrEqual(0)
    const projectFiles = cumulativeSolutionFiles(project, receiptIndex)

    const res = await apiJson<{
      data: {
        attempt: { passed: boolean }
        authoritative: { complete: boolean }
      }
    }>('/attempts', {
      method: 'POST',
      body: JSON.stringify({
        clientAttemptId: randomUUID(),
        challengeId: 'js-project-tip-receipt-004',
        source: '',
        hintsUsed: 0,
        durationMs: 1000,
        projectId: project.id,
        projectFiles,
      }),
    })
    expect(res.status, logs()).toBe(201)
    expect(res.body.data.attempt.passed).toBe(true)
    expect(res.body.data.authoritative.complete).toBe(true)
  }, 30_000)
})
