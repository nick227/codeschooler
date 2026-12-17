import { sfx } from '../../../audio'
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
    const release = sfx.suppress()
    try {
      while (queue.current.length) {
        const text = queue.current.shift()!
        current.current = output.speak(text, { ...(settingsRef.current.voiceId ? { voiceId: settingsRef.current.voiceId } : {}), rate: settingsRef.current.rate })
        await current.current.done
      }
    } finally {
      release()
      current.current = undefined
      pumping.current = false
      setSpeaking(false)
    }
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
    sfx.prepare()
    const release = sfx.suppress()
    setRecording({ status: 'recording', interim: '' })
    try {
      const result = await input.startTurn(LANG, (interim) => setRecording({ status: 'recording', interim }), { local: Boolean(recognition.result?.local) })
      release()
      sfx.emit('interview.recordStop')
      setRecording({ status: 'idle' })
      if (result.text) onText(existing.trim() ? `${existing.trim()} ${result.text}` : result.text)
      else setRecording({ status: 'error', message: "I didn't catch anything. Try again, or type your answer." })
    } catch (cause) {
      setRecording({ status: 'error', message: cause instanceof SpeechInputError ? cause.message : 'Recording failed. You can keep typing.' })
    } finally { release() }
  }, [input, recognition, stopSpeaking])

  const recognitionAvailable = Boolean(recognition.result?.available)
  const micOn = recording.status === 'recording'

  const microphone: ReactNode = (
    <span className="interview-participant__status">
      <span className={`interview-status-dot${micOn ? ' is-recording' : ''}`} aria-hidden="true" />
      {micOn ? 'Microphone on · recording your answer' : settings.answerByVoice && recognitionAvailable ? 'Voice ready' : 'Text mode'}
    </span>
  )

  const interviewerControls: ReactNode = voices?.length ? (
    <div className="interview-voice interview-voice--compact" role="group" aria-label="Interviewer audio">
      <button
        type="button"
        className="interview-icon-button"
        aria-pressed={!settings.speak}
        aria-label={settings.speak ? 'Mute interviewer' : 'Unmute interviewer'}
        title={settings.speak ? 'Mute interviewer' : 'Unmute interviewer'}
        onClick={() => setSettings({ speak: !settings.speak })}
      >
        {settings.speak ? <SpeakerOnIcon /> : <SpeakerOffIcon />}
      </button>
      {speaking ? (
        <button
          type="button"
          className="interview-icon-button"
          aria-label="Stop speaking"
          title="Stop speaking"
          onClick={stopSpeaking}
        >
          <StopIcon />
        </button>
      ) : (
        <button
          type="button"
          className="interview-icon-button"
          aria-label="Replay question"
          title="Replay question"
          onClick={replay}
          disabled={!enabled}
        >
          <ReplayIcon />
        </button>
      )}
    </div>
  ) : null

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

  return { status: speaking ? 'Speaking' : undefined, interviewerControls, microphone, settings: settingsPanel, answerInput }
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
      <button type="button" className="interview-tool" onClick={onStart}>Answer by voice</button>
      {recognition.local ? <span className="interview-muted">Speech is recognised on this device.</span> : null}
      {recognition.requiresDownload && onInstall ? (
        <button type="button" className="text-button" disabled={installing} onClick={() => { setInstalling(true); void onInstall().finally(() => setInstalling(false)) }}>{installing ? 'Downloading…' : 'Download on-device speech (about 60 MB)'}</button>
      ) : null}
      {recording.status === 'error' ? <span className="interview-voice__notice" role="alert">{recording.message}</span> : null}
    </div>
  )
}

interface VoiceFieldProps {
  settings: VoiceSettings
  onChange: (patch: Partial<VoiceSettings>) => void
  voices: VoiceInfo[] | undefined
  /** The browser offers recognition at all. */
  supported: boolean
  /** Full capability, known only after the candidate opted into voice answers. */
  recognition: SpeechInputCapability | undefined
}

function recognitionNote({ settings, supported, recognition }: VoiceFieldProps) {
  if (!supported) return 'Not available in this browser. Typing works for every question.'
  if (!settings.answerByVoice) return undefined
  if (recognition === undefined) return 'Checking speech recognition…'
  if (recognition.local) return 'Speech is recognised on this device. The microphone opens only when you press Answer by voice, and audio is never stored.'
  return 'The microphone opens only when you press Answer by voice. Your browser may use its own online speech service; Code Trainer never receives or stores audio. You can edit the text before submitting.'
}

function VoiceSwitch({ label, detail, checked, disabled, onChange }: { label: string; detail?: string; checked: boolean; disabled: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label className={`interview-switch${checked ? ' is-on' : ''}${disabled ? ' is-disabled' : ''}`}>
      <input type="checkbox" role="switch" checked={checked} disabled={disabled} onChange={(event) => onChange(event.target.checked)} />
      <span className="interview-switch__text">
        <strong>{label}</strong>
        {detail ? <span>{detail}</span> : null}
      </span>
      <span className="interview-switch__track" aria-hidden="true" />
    </label>
  )
}

/** Interviewer audio and spoken answers: the two settings most candidates touch. */
export function VoicePrimaryFields(props: VoiceFieldProps) {
  const { settings, onChange, voices, supported } = props
  const note = recognitionNote(props)
  return (
    <div className="interview-switches">
      <VoiceSwitch label="The interviewer reads questions aloud" checked={settings.speak && Boolean(voices?.length)} disabled={!voices?.length}
        detail={voices && !voices.length ? 'No speech voices are installed in this browser.' : undefined} onChange={(speak) => onChange({ speak })} />
      <VoiceSwitch label="Answer discussion questions by voice" checked={settings.answerByVoice && supported} disabled={!supported}
        detail={note} onChange={(answerByVoice) => onChange({ answerByVoice })} />
    </div>
  )
}

/** Voice and speed, for the Additional settings section. */
export function VoiceAdvancedFields({ settings, onChange, voices }: VoiceFieldProps) {
  const english = (voices ?? []).filter((voice) => voice.lang.toLowerCase().startsWith('en'))
  const options = english.length ? english : voices ?? []
  if (!voices?.length) return null
  return (
    <>
      <label className="interview-setting">
        <span>Voice</span>
        <select value={settings.voiceId ?? ''} onChange={(event) => onChange(event.target.value ? { voiceId: event.target.value } : { voiceId: undefined })}>
          <option value="">Browser default</option>
          {options.map((voice) => <option key={voice.id} value={voice.id}>{voice.name}{voice.local ? '' : ' (online)'}</option>)}
        </select>
      </label>
      <label className="interview-setting">
        <span>Speech speed</span>
        <span className="interview-setting__range">
          <input type="range" min={0.7} max={1.5} step={0.1} value={settings.rate} onChange={(event) => onChange({ rate: Number(event.target.value) })} aria-valuetext={`${settings.rate.toFixed(1)} times`} />
          <output>{settings.rate.toFixed(1)}×</output>
        </span>
      </label>
    </>
  )
}

/** The room's Settings panel: everything in one place. */
export function VoiceSettingsFields(props: VoiceFieldProps) {
  return (
    <div className="interview-settings">
      <VoicePrimaryFields {...props} />
      <VoiceAdvancedFields {...props} />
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

function SpeakerOnIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M2.5 6.2H5l3.3-2.7v9L5 9.8H2.5V6.2Z" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" />
      <path d="M10.8 5.5a3.6 3.6 0 0 1 0 5M12.6 3.8a6 6 0 0 1 0 8.4" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  )
}

function SpeakerOffIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M2.5 6.2H5l3.3-2.7v9L5 9.8H2.5V6.2Z" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" />
      <path d="m10.8 6 3 4m0-4-3 4" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  )
}

function ReplayIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M3.5 7.5A4.7 4.7 0 1 1 5 11.4" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
      <path d="M3.3 4.3v3.3h3.3" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function StopIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <rect x="4.2" y="4.2" width="7.6" height="7.6" rx="1.2" fill="currentColor" />
    </svg>
  )
}
