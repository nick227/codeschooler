import { BrowserSpeechInput, BrowserSpeechOutput } from './browser'
import { FakeSpeechInput, FakeSpeechOutput, type FakeSpeechControl } from './testing'
import type { SpeechInput, SpeechOutput } from './types'

export interface SpeechProviders { output: SpeechOutput; input: SpeechInput }

let providers: SpeechProviders | undefined

/**
 * One place decides which providers the room uses. Later releases add hosted
 * transcription and ElevenLabs here behind explicit settings (I14, I18);
 * nothing else in the room changes.
 */
export function speechProviders(): SpeechProviders {
  if (providers) return providers
  const fake = import.meta.env.DEV ? (window as unknown as { __interviewFakeSpeech?: FakeSpeechControl }).__interviewFakeSpeech : undefined
  providers = fake ? { output: new FakeSpeechOutput(fake), input: new FakeSpeechInput(fake) } : { output: new BrowserSpeechOutput(), input: new BrowserSpeechInput() }
  return providers
}
