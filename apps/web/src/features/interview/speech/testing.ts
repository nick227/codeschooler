import type { SpeechHandle, SpeechInput, SpeechOutput, TurnResult, VoiceInfo } from './types'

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
}

export class FakeSpeechOutput implements SpeechOutput {
  readonly kind = 'fake' as const
  constructor(private readonly control: FakeSpeechControl) {}
  async capability() { return { available: true, voices: [{ id: 'fake', name: 'Test voice', lang: 'en-US', local: true }] } }
  speak(text: string): SpeechHandle {
    this.control.spoken.push(text)
    return { done: new Promise((resolve) => setTimeout(resolve, 50)), cancel: () => undefined }
  }
  cancel() { /* instantaneous */ }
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
