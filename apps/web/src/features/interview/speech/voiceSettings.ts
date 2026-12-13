// Voice preferences live on this device only.
const KEY = 'code-trainer:interview-voice:v1'

export interface VoiceSettings {
  /** The interviewer reads questions aloud. */
  speak: boolean
  /** Offer "Answer by voice" on discussion questions. Opening the microphone is always a separate action. */
  answerByVoice: boolean
  voiceId?: string | undefined
  rate: number
  /** The candidate has seen the notice that their browser may process speech remotely. */
  remoteNoticeAccepted?: boolean
}

export const DEFAULT_VOICE_SETTINGS: VoiceSettings = { speak: true, answerByVoice: false, rate: 1 }

export function loadVoiceSettings(): VoiceSettings {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? { ...DEFAULT_VOICE_SETTINGS, ...(JSON.parse(raw) as Partial<VoiceSettings>) } : DEFAULT_VOICE_SETTINGS
  } catch {
    return DEFAULT_VOICE_SETTINGS
  }
}

export function saveVoiceSettings(settings: VoiceSettings) {
  try { localStorage.setItem(KEY, JSON.stringify(settings)) } catch { /* storage full or blocked: settings stay in memory */ }
}
