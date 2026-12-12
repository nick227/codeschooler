import { describe, expect, it } from 'vitest'
import { buildProgram, buildSyncProgram } from '../sandboxWrap'

interface WrapResult {
  logs: string[]
  probes: Record<string, { ok: boolean; value?: unknown; error?: string }>
  outputTruncated: boolean
  runtimeError?: string
}

async function runAsync(source: string, probes: string[] = [], maxOutputBytes = 1024): Promise<WrapResult> {
  const compiled = new Function(buildProgram(source, probes, { maxOutputBytes })) as () => Promise<WrapResult>
  return compiled()
}

function runSync(source: string, probes: string[] = [], maxOutputBytes = 1024): WrapResult {
  const program = buildSyncProgram(source, probes, { maxOutputBytes, localPrefix: '__ct_test_' })
  const compiled = new Function(program) as () => WrapResult
  return compiled()
}

describe('sandbox wrap parity', () => {
  it('shares UTF-8 partial truncation between async and sync hosts', async () => {
    const asyncResult = await runAsync('console.log("éééé")', [], 5)
    const syncResult = runSync('console.log("éééé")', [], 5)
    expect(asyncResult).toEqual(syncResult)
    expect(syncResult.logs).toEqual(['éé'])
    expect(syncResult.outputTruncated).toBe(true)
  })

  it('captures probes without contaminating learner logs on both hosts', async () => {
    const source = 'function answer() { console.log("probe noise"); return 42 }'
    const asyncResult = await runAsync(source, ['answer()'])
    const syncResult = runSync(source, ['answer()'])
    expect(asyncResult.logs).toEqual([])
    expect(syncResult.logs).toEqual([])
    expect(asyncResult.probes['answer()']).toEqual({ ok: true, value: 42 })
    expect(syncResult.probes['answer()']).toEqual({ ok: true, value: 42 })
  })

  it('keeps nonce-prefixed sync locals from colliding with learner bindings', () => {
    const result = runSync('const logs = "learner"; console.log(logs)', [])
    expect(result.logs).toEqual(['learner'])
    expect(result.runtimeError).toBeUndefined()
  })
})
