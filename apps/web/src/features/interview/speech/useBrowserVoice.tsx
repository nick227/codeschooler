import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import type { ConversationEntry } from '@code-trainer/interview-engine'
import type { VoiceRoomIntegration } from '../InterviewRoomPage'
import { speechProviders } from './providers'
import { SpeechInputError, type SpeechHandle, type SpeechInput, type SpeechInputCapability, type VoiceInfo } from './types'
import { loadVoiceSettings, saveVoiceSettings, type VoiceSettings } from './voiceSettings'

const LANG = 'en-US'
type Recording = { status: 'idle' } | { status: 'notice' } | { status: 'recording'; interim: string } | { status: 'error'; message: string }

/** Interviewer voice and spoken answers for the room (I09–I10). Text stays complete without either. */
function useBrowserVoice({ entries, enabled }: { entries: ConversationEntry[]; enabled: boolean }) {
  const { output, input } = speechProviders()
  const [settings, setSettingsState] = useState<VoiceSettings>(loadVoiceSettings)
  const [voices, setVoices] = useState<VoiceInfo[]>()
  const [speaking, setSpeaking] = useState(false)
  const [recording, setRecording] = useState<Recording>({ status: 'idle' })
  // Lines already in the transcript when the room opened are never re-read on resume.
  const spokenUpTo = useRef(entries.length)
  const queue = useRef<string[]>([])
  const current = useRef<SpeechHandle | undefined>(undefined)
  const pumping = useRef(false)
  const settingsRef = useRef(settings)
  settingsRef.current = settings

  useEffect(() => {
    let cancelled = false
    void output.capability().then((result) => { if (!cancelled) setVoices(result.available ? result.voices : []) })
    return () => { cancelled = true }
  }, [output])
  const recognition = useRecognition(input, settings.answerByVoice)

  const stopSpeaking = useCallback(() => {
    queue.current = []
    current.current?.cancel()
    output.cancel()
    setSpeaking(false)
  }, [output])

  const pump = useCallback(async () => {
    if (pumping.current) return
    pumping.current = true
    setSpeaking(true)
    while (queue.current.length) {
      const text = queue.current.shift()!
      current.current = output.speak(text, { ...(settingsRef.current.voiceId ? { voiceId: settingsRef.current.voiceId } : {}), rate: settingsRef.current.rate })
      await current.current.done
    }
    current.current = undefined
    pumping.current = false
    setSpeaking(false)
  }, [output])

  useEffect(() => {
    const fresh = entries.slice(spokenUpTo.current)
    spokenUpTo.current = entries.length
    if (!enabled || !settings.speak || !voices?.length || recording.status === 'recording') return
    const lines = fresh.filter((entry) => entry.speaker === 'interviewer').map((entry) => entry.text)
    if (!lines.length) return
    queue.current.push(...lines)
    void pump()
  }, [entries, enabled, settings.speak, voices, recording.status, pump])

  useEffect(() => () => { queue.current = []; output.cancel(); input.stopTurn() }, [output, input])

  const setSettings = useCallback((patch: Partial<VoiceSettings>) => {
    setSettingsState((previous) => {
      const next = { ...previous, ...patch }
      saveVoiceSettings(next)
      return next
    })
    if (patch.speak === false) stopSpeaking()
  }, [stopSpeaking])

  const replay = useCallback(() => {
    const last = [...entries].reverse().find((entry) => entry.speaker === 'interviewer')
    if (!last) return
    stopSpeaking()
    queue.current.push(last.text)
    void pump()
  }, [entries, pump, stopSpeaking])

  const beginTurn = useCallback(async (onText: (text: string) => void, existing: string) => {
    stopSpeaking()
    setRecording({ status: 'recording', interim: '' })
    try {
      const result = await input.startTurn(LANG, (interim) => setRecording({ status: 'recording', interim }), { local: Boolean(recognition.result?.local) })
      setRecording({ status: 'idle' })
      if (result.text) onText(existing.trim() ? `${existing.trim()} ${result.text}` : result.text)
      else setRecording({ status: 'error', message: "I didn't catch anything. Try again, or type your answer." })
    } catch (cause) {
      setRecording({ status: 'error', message: cause instanceof SpeechInputError ? cause.message : 'Recording failed. You can keep typing.' })
    }
  }, [input, recognition, stopSpeaking])

  const recognitionAvailable = Boolean(recognition.result?.available)
  const micOn = recording.status === 'recording'

  const controls: ReactNode = (
    <div className="interview-voice" role="group" aria-label="Audio">
      <p className="interview-tile__status">
        <span className={`interview-status-dot${micOn ? ' is-recording' : ''}`} aria-hidden="true" />
        {micOn ? 'Microphone on · recording your answer' : settings.answerByVoice && recognitionAvailable ? 'Microphone off · press Answer by voice to speak' : 'Microphone off · text answers'}
      </p>
      {voices?.length ? (
        <>
          <button type="button" className="text-button" aria-pressed={!settings.speak} onClick={() => setSettings({ speak: !settings.speak })}>{settings.speak ? 'Mute interviewer' : 'Unmute interviewer'}</button>
          {speaking ? <button type="button" className="text-button" onClick={stopSpeaking}>Stop speaking</button> : <button type="button" className="text-button" onClick={replay} disabled={!enabled}>Replay question</button>}
        </>
      ) : null}
    </div>
  )

  const settingsPanel: ReactNode = (
    <VoiceSettingsFields settings={settings} onChange={setSettings} voices={voices} supported={input.supported()} recognition={recognition.result} />
  )

  const answerInput = settings.answerByVoice && recognitionAvailable
    ? (onText: (text: string) => void, existing: string) => (
      <VoiceAnswerControl
        recording={recording}
        recognition={recognition.result!}
        noticeAccepted={Boolean(settings.remoteNoticeAccepted)}
        onStart={() => {
          if (!recognition.result!.local && !settings.remoteNoticeAccepted) setRecording({ status: 'notice' })
          else void beginTurn(onText, existing)
        }}
        onAcceptNotice={() => { setSettings({ remoteNoticeAccepted: true }); void beginTurn(onText, existing) }}
        onDecline={() => setRecording({ status: 'idle' })}
        onStop={() => input.stopTurn()}
        onInstall={input.install ? async () => { if (await input.install!(LANG)) recognition.refresh() } : undefined}
      />
    )
    : undefined

  return { status: speaking ? 'Speaking' : undefined, controls, settings: settingsPanel, answerInput }
}

function VoiceAnswerControl({ recording, recognition, onStart, onAcceptNotice, onDecline, onStop, onInstall }: {
  recording: Recording
  recognition: SpeechInputCapability
  noticeAccepted: boolean
  onStart: () => void
  onAcceptNotice: () => void
  onDecline: () => void
  onStop: () => void
  onInstall?: () => Promise<void>
}) {
  const [installing, setInstalling] = useState(false)
  if (recording.status === 'notice') {
    return (
      <div className="interview-voice interview-voice--notice" role="alertdialog" aria-label="Speech recognition notice">
        <p className="interview-voice__notice">Your browser didn't confirm on-device speech recognition, so it may send your voice to its own speech service to turn it into text. Code Trainer never receives or stores audio.</p>
        <button type="button" className="secondary-button" onClick={onAcceptNotice}>Continue with voice</button>
        <button type="button" className="text-button" onClick={onDecline}>Keep typing</button>
      </div>
    )
  }
  if (recording.status === 'recording') {
    return (
      <div className="interview-voice" aria-live="polite">
        <button type="button" className="secondary-button" onClick={onStop}>Stop recording</button>
        <span className="interview-muted">{recording.interim ? `Hearing: ${recording.interim}` : 'Listening…'}</span>
      </div>
    )
  }
  return (
    <div className="interview-voice">
      <button type="button" className="text-button" onClick={onStart}>Answer by voice</button>
      {recognition.local ? <span className="interview-muted">Speech is recognised on this device.</span> : null}
      {recognition.requiresDownload && onInstall ? (
        <button type="button" className="text-button" disabled={installing} onClick={() => { setInstalling(true); void onInstall().finally(() => setInstalling(false)) }}>{installing ? 'Downloading…' : 'Download on-device speech (about 60 MB)'}</button>
      ) : null}
      {recording.status === 'error' ? <span className="interview-voice__notice" role="alert">{recording.message}</span> : null}
    </div>
  )
}

/** Shared by the setup page and the room's Settings tab. */
export function VoiceSettingsFields({ settings, onChange, voices, supported, recognition }: {
  settings: VoiceSettings
  onChange: (patch: Partial<VoiceSettings>) => void
  voices: VoiceInfo[] | undefined
  /** The browser offers recognition at all. */
  supported: boolean
  /** Full capability, known only after the candidate opted into voice answers. */
  recognition: SpeechInputCapability | undefined
}) {
  const english = (voices ?? []).filter((voice) => voice.lang.toLowerCase().startsWith('en'))
  const options = english.length ? english : voices ?? []
  return (
    <div className="interview-settings">
      <label>
        <input type="checkbox" checked={settings.speak && Boolean(voices?.length)} disabled={!voices?.length} onChange={(event) => onChange({ speak: event.target.checked })} />
        The interviewer reads questions aloud
      </label>
      {voices && !voices.length ? <p className="interview-muted">This browser has no speech voices installed, so questions appear as text only.</p> : null}
      {options.length ? (
        <label>
          Voice
          <select value={settings.voiceId ?? ''} onChange={(event) => onChange(event.target.value ? { voiceId: event.target.value } : { voiceId: undefined })}>
            <option value="">Browser default</option>
            {options.map((voice) => <option key={voice.id} value={voice.id}>{voice.name}{voice.local ? '' : ' (online)'}</option>)}
          </select>
        </label>
      ) : null}
      {voices?.length ? (
        <label>
          Speed
          <input type="range" min={0.7} max={1.5} step={0.1} value={settings.rate} onChange={(event) => onChange({ rate: Number(event.target.value) })} aria-valuetext={`${settings.rate.toFixed(1)} times`} />
          <span>{settings.rate.toFixed(1)}×</span>
        </label>
      ) : null}
      <label>
        <input type="checkbox" checked={settings.answerByVoice && supported} disabled={!supported} onChange={(event) => onChange({ answerByVoice: event.target.checked })} />
        Answer discussion questions by voice
      </label>
      <p className="interview-muted">
        {!supported ? 'Speech recognition is not available in this browser. Typing works for every question.'
          : !settings.answerByVoice ? 'Turn this on to answer by speaking. The microphone opens only when you press Answer by voice.'
            : recognition === undefined ? 'Checking speech recognition…'
              : recognition.local ? 'Speech is recognised on this device. The microphone opens only when you press Answer by voice, and audio is never stored.'
              : 'The microphone opens only when you press Answer by voice. Your browser may use its own online speech service; Code Trainer never receives or stores audio. You can edit the text before submitting.'}
      </p>
    </div>
  )
}

/** Full recognition capability, checked only once voice answers are switched on. */
function useRecognition(input: SpeechInput, wanted: boolean) {
  const [result, setResult] = useState<SpeechInputCapability>()
  const [version, setVersion] = useState(0)
  useEffect(() => {
    if (!wanted || !input.supported()) { setResult(undefined); return }
    let cancelled = false
    void input.capability(LANG).then((next) => { if (!cancelled) setResult(next) })
    return () => { cancelled = true }
  }, [input, wanted, version])
  const refresh = useCallback(() => setVersion((value) => value + 1), [])
  return { result, refresh }
}

/** Shared state for the setup page. */
export function useVoiceSetup() {
  const { output, input } = speechProviders()
  const [settings, setSettingsState] = useState<VoiceSettings>(loadVoiceSettings)
  const [voices, setVoices] = useState<VoiceInfo[]>()
  useEffect(() => {
    let cancelled = false
    void output.capability().then((result) => { if (!cancelled) setVoices(result.available ? result.voices : []) })
    return () => { cancelled = true }
  }, [output])
  const recognition = useRecognition(input, settings.answerByVoice)
  const onChange = useCallback((patch: Partial<VoiceSettings>) => setSettingsState((previous) => { const next = { ...previous, ...patch }; saveVoiceSettings(next); return next }), [])
  return { settings, onChange, voices, supported: input.supported(), recognition: recognition.result }
}

export const browserVoice: VoiceRoomIntegration = { useVoice: useBrowserVoice }
