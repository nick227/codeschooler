import type { SpeechHandle, SpeechInput, SpeechOutput, SpeechOutcome, TurnResult, VoiceInfo } from './types'

/* Null providers keep the room text-only; fake providers drive Playwright (real speech is a manual check). */

export class NullSpeechOutput implements SpeechOutput {
  readonly kind = 'none' as const
  async capability() { return { available: false, voices: [] as VoiceInfo[] } }
  speak(): SpeechHandle { return { done: Promise.resolve(), cancel: () => undefined } }
  cancel() { /* nothing to cancel */ }
}

export class NullSpeechInput implements SpeechInput {
  readonly kind = 'none' as const
  supported() { return false }
  async capability() { return { available: false, local: false } }
  startTurn(): Promise<TurnResult> { return Promise.reject(new Error('Speech recognition is not available.')) }
  stopTurn() { /* nothing to stop */ }
}

export interface FakeSpeechControl {
  spoken: string[]
  /** Text the next recording turn "hears". */
  nextTranscript: string
  local: boolean
  delayMs?: number
  cancelled?: number
}

export class FakeSpeechOutput implements SpeechOutput {
  readonly kind = 'fake' as const
  constructor(private readonly control: FakeSpeechControl) {}
  async capability() { return { available: true, voices: [{ id: 'fake', name: 'Test voice', lang: 'en-US', local: true }] } }
  private active?: () => void
  speak(text: string): SpeechHandle {
    this.cancel()
    this.control.spoken.push(text)
    let finish!: (result: SpeechOutcome) => void
    const outcome = new Promise<SpeechOutcome>((resolve) => { finish = resolve })
    const timer = setTimeout(() => { this.active = undefined; finish('completed') }, this.control.delayMs ?? 50)
    const cancel = () => {
      if (this.active !== cancel) return
      this.active = undefined
      clearTimeout(timer)
      this.control.cancelled = (this.control.cancelled ?? 0) + 1
      finish('cancelled')
    }
    this.active = cancel
    return { done: outcome.then(() => undefined), outcome, cancel }
  }
  cancel() { this.active?.() }
}

export class FakeSpeechInput implements SpeechInput {
  readonly kind = 'fake' as const
  private finish?: () => void
  constructor(private readonly control: FakeSpeechControl) {}
  supported() { return true }
  async capability() { return { available: true, local: this.control.local } }
  startTurn(_lang: string, onInterim: (text: string) => void): Promise<TurnResult> {
    return new Promise((resolve) => {
      const words = this.control.nextTranscript.split(' ')
      onInterim(words.slice(0, Math.ceil(words.length / 2)).join(' '))
      this.finish = () => { this.finish = undefined; resolve({ text: this.control.nextTranscript }) }
    })
  }
  stopTurn() { this.finish?.() }
}
