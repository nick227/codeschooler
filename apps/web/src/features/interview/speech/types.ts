// Speech providers (docs/25 §6). Output and input are independent and
// replaceable: the room only ever hands text to SpeechOutput and receives
// text from SpeechInput. No provider stores audio.

export interface VoiceInfo { id: string; name: string; lang: string; local: boolean }

export type SpeechOutcome = 'completed' | 'cancelled' | 'failed'

export interface SpeechHandle {
  /** Resolves when every chunk has been spoken or the handle was cancelled. */
  done: Promise<void>
  /** Optional explicit outcome for position-aware consumers. Legacy callers can await done. */
  outcome?: Promise<SpeechOutcome>
  cancel(): void
}

/** Optional identity for cached/aligned narration. No learner-specific data. */
export interface SpeechSource {
  lessonId: string
  revision: number
  segmentId: string
}

export interface SpeechOptions {
  voiceId?: string
  rate?: number
  source?: SpeechSource
}

export interface SpeechOutput {
  readonly kind: 'browser' | 'none' | 'fake' | 'hosted'
  capability(): Promise<{ available: boolean; voices: VoiceInfo[] }>
  speak(text: string, options?: SpeechOptions): SpeechHandle
  cancel(): void
}

export interface SpeechInputCapability {
  available: boolean
  /** True only when the browser confirmed on-device recognition for the language. */
  local: boolean
  /** On-device recognition exists but the language pack must be downloaded first. */
  requiresDownload?: boolean
}

export interface TurnResult { text: string }

export class SpeechInputError extends Error {
  constructor(readonly code: 'not-allowed' | 'no-speech' | 'unavailable' | 'network' | 'aborted' | 'failed', message: string) {
    super(message)
  }
}

export interface SpeechInput {
  readonly kind: 'browser' | 'none' | 'fake'
  /** Cheap check with no side effects: does this browser offer recognition at all? */
  supported(): boolean
  /** Full check, including on-device availability. Run only once the candidate opts into voice answers. */
  capability(lang: string): Promise<SpeechInputCapability>
  /** Downloads an on-device language pack. Must run from a user gesture. */
  install?(lang: string): Promise<boolean>
  /** Opens the microphone for one answer. Resolves with the final text when the turn ends. */
  startTurn(lang: string, onInterim: (text: string) => void, options?: { local?: boolean }): Promise<TurnResult>
  stopTurn(): void
}
