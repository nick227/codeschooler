import { describe, expect, it } from 'vitest'
import { NarrationPlayer } from './narration'
import type { SpeechOutcome, SpeechOutput } from './types'

function setup() {
  const calls: Array<{ text: string; finish: (result: SpeechOutcome) => void }> = []
  const output: SpeechOutput = {
    kind: 'fake',
    async capability() { return { available: true, voices: [] } },
    speak(text) {
      let finish!: (result: SpeechOutcome) => void
      const outcome = new Promise<SpeechOutcome>((resolve) => { finish = resolve })
      calls.push({ text, finish })
      return { done: outcome.then(() => undefined), outcome, cancel: () => finish('cancelled') }
    },
    cancel() {},
  }
  return { calls, player: new NarrationPlayer(output, [{ id: 'a', text: 'First.' }, { id: 'b', text: 'Second.' }]) }
}
const flush = async () => { await Promise.resolve(); await Promise.resolve() }

describe('NarrationPlayer', () => {
  it('advances through segments and replays from the start after completion', async () => {
    const { player, calls } = setup()
    player.play()
    expect(calls[0]?.text).toBe('First.')
    calls[0]!.finish('completed')
    await flush()
    expect(player.getSnapshot()).toEqual({ status: 'playing', index: 1 })
    calls[1]!.finish('completed')
    await flush()
    expect(player.getSnapshot().status).toBe('ended')
    player.play()
    expect(calls[2]?.text).toBe('First.')
  })

  it('pauses, resumes the same segment and ignores stale completions', async () => {
    const { player, calls } = setup()
    player.play()
    player.pause()
    player.play()
    await flush()
    expect(player.getSnapshot()).toEqual({ status: 'playing', index: 0 })
    expect(calls.map((call) => call.text)).toEqual(['First.', 'First.'])
    player.seek(1)
    await flush()
    expect(calls[2]?.text).toBe('Second.')
    expect(player.getSnapshot().index).toBe(1)
    player.stop()
    await flush()
    expect(player.getSnapshot()).toEqual({ status: 'idle', index: 0 })
  })

  it('selects a position while paused and does not silently skip failures', async () => {
    const { player, calls } = setup()
    player.seek(1)
    expect(calls).toHaveLength(0)
    player.play()
    calls[0]!.finish('failed')
    await flush()
    expect(player.getSnapshot()).toEqual({ status: 'error', index: 1 })
  })
})
