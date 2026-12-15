import { speechChunks } from './chunking'
import { SpeechInputError, type SpeechHandle, type SpeechInput, type SpeechInputCapability, type SpeechOutput, type SpeechOutcome, type TurnResult, type VoiceInfo } from './types'

/* Browser-native providers. Capability is always detected at runtime; we never sniff the browser. */

type RecognitionResultList = ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }>
interface Recognition {
  lang: string
  continuous: boolean
  interimResults: boolean
  processLocally?: boolean
  onresult: ((event: { resultIndex: number; results: RecognitionResultList }) => void) | null
  onerror: ((event: { error: string }) => void) | null
  onend: (() => void) | null
  start(): void
  stop(): void
  abort(): void
}
interface RecognitionConstructor {
  new (): Recognition
  available?: (options: { langs: string[]; processLocally?: boolean }) => Promise<'available' | 'downloadable' | 'downloading' | 'unavailable'>
  install?: (options: { langs: string[]; processLocally?: boolean }) => Promise<boolean>
}

const AVAILABILITY_TIMEOUT_MS = 2500

export function recognitionConstructor(): RecognitionConstructor | undefined {
  if (typeof window === 'undefined') return undefined
  const scope = window as unknown as { SpeechRecognition?: RecognitionConstructor; webkitSpeechRecognition?: RecognitionConstructor }
  return scope.SpeechRecognition ?? scope.webkitSpeechRecognition
}

export class BrowserSpeechOutput implements SpeechOutput {
  readonly kind = 'browser' as const
  private active?: () => void

  private get synth() { return typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : undefined }

  async capability() {
    const synth = this.synth
    if (!synth || typeof SpeechSynthesisUtterance === 'undefined') return { available: false, voices: [] }
    let voices = synth.getVoices()
    if (!voices.length) {
      // Chromium fills the list asynchronously.
      voices = await new Promise<SpeechSynthesisVoice[]>((resolve) => {
        const done = () => { synth.removeEventListener('voiceschanged', done); resolve(synth.getVoices()) }
        synth.addEventListener('voiceschanged', done)
        setTimeout(done, 1500)
      })
    }
    const list: VoiceInfo[] = voices.map((voice) => ({ id: voice.voiceURI, name: voice.name, lang: voice.lang, local: voice.localService }))
    return { available: list.length > 0, voices: list }
  }

  speak(text: string, options: { voiceId?: string; rate?: number } = {}): SpeechHandle {
    this.cancel()
    const synth = this.synth
    if (!synth || typeof SpeechSynthesisUtterance === 'undefined') {
      return { done: Promise.resolve(), outcome: Promise.resolve('failed'), cancel: () => undefined }
    }
    const voice = options.voiceId ? synth.getVoices().find((entry) => entry.voiceURI === options.voiceId) : undefined
    const chunks = speechChunks(text)
    let index = 0
    let settled = false
    let utterance: SpeechSynthesisUtterance | undefined
    let resolveOutcome!: (outcome: SpeechOutcome) => void
    const outcome = new Promise<SpeechOutcome>((resolve) => { resolveOutcome = resolve })
    const finish = (result: SpeechOutcome) => {
      if (settled) return
      settled = true
      if (utterance) { utterance.onend = null; utterance.onerror = null }
      if (this.active === cancel) this.active = undefined
      resolveOutcome(result)
    }
    const cancel = () => {
      if (settled) return
      finish('cancelled')
      synth.cancel()
    }
    const next = () => {
      if (settled) return
      const chunk = chunks[index++]
      if (chunk === undefined) { finish('completed'); return }
      try {
        utterance = new SpeechSynthesisUtterance(chunk)
        if (voice) { utterance.voice = voice; utterance.lang = voice.lang }
        utterance.rate = options.rate ?? 1
        utterance.onend = next
        utterance.onerror = () => finish('failed')
        synth.speak(utterance)
      } catch { finish('failed') }
    }
    this.active = cancel
    next()
    return { done: outcome.then(() => undefined), outcome, cancel }
  }

  cancel() {
    this.active?.()
  }
}

export class BrowserSpeechInput implements SpeechInput {
  readonly kind = 'browser' as const
  private active?: Recognition

  supported() { return Boolean(recognitionConstructor()) }

  async capability(lang: string): Promise<SpeechInputCapability> {
    const Constructor = recognitionConstructor()
    if (!Constructor) return { available: false, local: false }
    if (typeof Constructor.available === 'function') {
      try {
        // Some builds never settle this promise; treat silence as "not confirmed".
        const local = await Promise.race([
          Constructor.available({ langs: [lang], processLocally: true }),
          new Promise<'timeout'>((resolve) => setTimeout(() => resolve('timeout'), AVAILABILITY_TIMEOUT_MS)),
        ])
        if (local === 'available') return { available: true, local: true }
        if (local === 'downloadable' || local === 'downloading') return { available: true, local: false, requiresDownload: true }
      } catch { /* fall through to the default recognizer */ }
    }
    // The browser offers recognition but did not confirm on-device processing:
    // the room discloses that audio may go to the browser vendor's service.
    return { available: true, local: false }
  }

  async install(lang: string) {
    const Constructor = recognitionConstructor()
    if (!Constructor?.install) return false
    try { return await Constructor.install({ langs: [lang], processLocally: true }) } catch { return false }
  }

  startTurn(lang: string, onInterim: (text: string) => void, options: { local?: boolean } = {}): Promise<TurnResult> {
    const Constructor = recognitionConstructor()
    if (!Constructor) return Promise.reject(new SpeechInputError('unavailable', 'Speech recognition is not available in this browser.'))
    this.active?.abort()
    const recognition = new Constructor()
    this.active = recognition
    recognition.lang = lang
    recognition.continuous = true
    recognition.interimResults = true
    if (options.local) recognition.processLocally = true
    let finalText = ''
    let failure: SpeechInputError | undefined
    return new Promise<TurnResult>((resolve, reject) => {
      recognition.onresult = (event) => {
        let interim = ''
        for (let index = event.resultIndex; index < event.results.length; index++) {
          const result = event.results[index]!
          if (result.isFinal) finalText += `${result[0]!.transcript} `
          else interim += result[0]!.transcript
        }
        onInterim(`${finalText}${interim}`.trim())
      }
      recognition.onerror = (event) => {
        const code = event.error === 'not-allowed' || event.error === 'service-not-allowed' ? 'not-allowed'
          : event.error === 'no-speech' ? 'no-speech' : event.error === 'network' ? 'network' : event.error === 'aborted' ? 'aborted' : 'failed'
        const messages = {
          'not-allowed': 'Microphone access was blocked. You can allow it in your browser settings, or keep typing.',
          'no-speech': "I didn't hear anything. Try again, or type your answer.",
          network: "Your browser's speech service could not be reached. You can keep typing.",
          aborted: 'Recording stopped.',
          failed: 'Speech recognition stopped unexpectedly. You can keep typing.',
          unavailable: 'Speech recognition is not available.',
        } as const
        failure = new SpeechInputError(code, messages[code])
      }
      recognition.onend = () => {
        if (this.active === recognition) this.active = undefined
        const text = finalText.trim()
        if (failure && !(failure.code === 'aborted' || (failure.code === 'no-speech' && text))) reject(failure)
        else resolve({ text })
      }
      try { recognition.start() } catch (cause) { reject(new SpeechInputError('failed', cause instanceof Error ? cause.message : 'Could not start recording.')) }
    })
  }

  stopTurn() { this.active?.stop() }
}
