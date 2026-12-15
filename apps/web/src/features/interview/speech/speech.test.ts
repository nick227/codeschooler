import { afterEach, describe, expect, it, vi } from 'vitest'
import { BrowserSpeechInput, BrowserSpeechOutput } from './browser'
import { speakableText, speechChunks } from './chunking'

type Handlers = { onresult: ((event: unknown) => void) | null; onerror: ((event: { error: string }) => void) | null; onend: (() => void) | null }

function installRecognition(available?: string) {
  const instances: Array<Handlers & { processLocally?: boolean; lang: string; start: () => void; stop: () => void; abort: () => void }> = []
  class FakeRecognition {
    lang = ''
    continuous = false
    interimResults = false
    processLocally?: boolean
    onresult = null
    onerror = null
    onend = null
    constructor() { instances.push(this as never) }
    start() { /* opened */ }
    stop() { (this as unknown as Handlers).onend?.() }
    abort() { /* closed */ }
    static available = available === undefined ? undefined : vi.fn(async () => available)
  }
  vi.stubGlobal('SpeechRecognition', FakeRecognition)
  return instances
}

afterEach(() => vi.unstubAllGlobals())

describe('speech chunking', () => {
  it('speaks sentence-sized chunks and does not read code aloud', () => {
    expect(speechChunks('Hello there. What does this print? ```js\nconsole.log(1)\n```')).toEqual(['Hello there.', 'What does this print?', '(see the code on screen)'])
    expect(speechChunks('Use `map` here.')).toEqual(['Use map here.'])
    const long = speechChunks(`${'word '.repeat(120)}end.`)
    expect(long.length).toBeGreaterThan(1)
    expect(long.every((chunk) => chunk.length <= 220)).toBe(true)
  })

  it('never reads a program aloud but keeps short programming terms', () => {
    expect(speakableText('What does this print? `function add(a, b) { return a + b; } console.log(add(2, 3));`')).toBe('What does this print? (see the code on screen)')
    expect(speakableText('Use `map`, not `forEach`, and check `items.length`.')).toBe('Use map, not forEach, and check items.length.')
    expect(speakableText('Return `null` when `if (!input) return;` applies.')).toBe('Return null when if (!input) return; applies.')
    expect(speakableText('Long: `Promise.resolve("hi").then((value) => console.log(value));`')).toBe('Long: (see the code on screen)')
  })

  it('stops at a code block cut off before its closing fence', () => {
    expect(speakableText('Here is a fix: ```js\nconst a = 1;\nconst b = 2;')).toBe('Here is a fix: (see the code on screen)')
  })
})

describe('browser speech input', () => {
  it('reports text-only when the browser has no recognizer', async () => {
    expect(await new BrowserSpeechInput().capability('en-US')).toEqual({ available: false, local: false })
  })

  it('prefers on-device recognition when the browser confirms it', async () => {
    const instances = installRecognition('available')
    const input = new BrowserSpeechInput()
    expect(await input.capability('en-US')).toEqual({ available: true, local: true })
    const turn = input.startTurn('en-US', () => undefined, { local: true })
    const recognition = instances[0]!
    expect(recognition.processLocally).toBe(true)
    recognition.onresult?.({ resultIndex: 0, results: [Object.assign([{ transcript: 'event delegation' }], { isFinal: true })] })
    input.stopTurn()
    expect(await turn).toEqual({ text: 'event delegation' })
  })

  it('flags a downloadable language pack and otherwise assumes remote processing', async () => {
    installRecognition('downloadable')
    expect(await new BrowserSpeechInput().capability('en-US')).toEqual({ available: true, local: false, requiresDownload: true })
    installRecognition()
    expect(await new BrowserSpeechInput().capability('en-US')).toEqual({ available: true, local: false })
  })

  it('does not wait forever when availability never settles', async () => {
    vi.useFakeTimers()
    try {
      installRecognition('available')
      ;(globalThis as unknown as { SpeechRecognition: { available: () => Promise<string> } }).SpeechRecognition.available = () => new Promise(() => undefined)
      const pending = new BrowserSpeechInput().capability('en-US')
      await vi.advanceTimersByTimeAsync(3000)
      expect(await pending).toEqual({ available: true, local: false })
    } finally {
      vi.useRealTimers()
    }
  })

  it('turns a blocked microphone into a readable error', async () => {
    const instances = installRecognition('unavailable')
    const turn = new BrowserSpeechInput().startTurn('en-US', () => undefined)
    expect(instances[0]!.processLocally).toBeUndefined()
    instances[0]!.onerror?.({ error: 'not-allowed' })
    instances[0]!.onend?.()
    await expect(turn).rejects.toMatchObject({ code: 'not-allowed' })
  })
})

describe('browser speech output', () => {
  function installSynthesis() {
    const utterances: Array<{ text: string; onend: (() => void) | null; onerror: (() => void) | null }> = []
    class FakeUtterance {
      onend = null
      onerror = null
      constructor(readonly text: string) { utterances.push(this) }
    }
    const synth = { getVoices: () => [], speak: vi.fn(), cancel: vi.fn() }
    vi.stubGlobal('SpeechSynthesisUtterance', FakeUtterance)
    vi.stubGlobal('speechSynthesis', synth)
    return { synth, utterances }
  }

  it('settles cancellation without relying on a browser end event', async () => {
    const { synth } = installSynthesis()
    const output = new BrowserSpeechOutput()
    const first = output.speak('First.')
    first.cancel()
    await expect(first.outcome).resolves.toBe('cancelled')
    await expect(first.done).resolves.toBeUndefined()
    const second = output.speak('Second.')
    first.cancel()
    expect(synth.cancel).toHaveBeenCalledTimes(1)
    second.cancel()
  })

  it('speaks all chunks in order and stops on synthesis failure', async () => {
    const { utterances, synth } = installSynthesis()
    const output = new BrowserSpeechOutput()
    const handle = output.speak('First sentence. Second sentence.')
    expect(utterances.map((entry) => entry.text)).toEqual(['First sentence.'])
    utterances[0]!.onend?.()
    expect(utterances.map((entry) => entry.text)).toEqual(['First sentence.', 'Second sentence.'])
    utterances[1]!.onend?.()
    await expect(handle.outcome).resolves.toBe('completed')
    const failing = output.speak('Third sentence. Fourth sentence.')
    utterances[2]!.onerror?.()
    await expect(failing.outcome).resolves.toBe('failed')
    expect(synth.speak).toHaveBeenCalledTimes(3)
  })
})
