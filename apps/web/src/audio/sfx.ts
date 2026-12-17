import { getSoundPreferences, subscribeSoundPreferences } from './preferences'
import { soundEvents, type SoundEvent, type SoundId } from './sounds'
import { prepareAudio, silenceAudio, synthesize } from './synthesizer'

const blockers = new Set<symbol>()
let last: { sound: SoundId; at: number } | undefined
function allowed() {
  const { enabled, volume } = getSoundPreferences()
  return enabled && volume > 0 && blockers.size === 0 && typeof document !== 'undefined' && !document.hidden
}
function priority(sound: SoundId) { return sound === 'achievement' ? 3 : sound === 'complete' || sound === 'alert' ? 2 : 1 }
function play(sound: SoundId) {
  if (!allowed()) return
  const now = Date.now()
  if (last?.sound === sound && now - last.at < 90) return
  last = { sound, at: now }
  synthesize(sound, getSoundPreferences().volume, priority(sound), allowed)
}
subscribeSoundPreferences(silenceAudio)
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => {
  if (document.hidden) silenceAudio()
})
export const sfx = {
  play,
  emit(event: SoundEvent) { play(soundEvents[event]) },
  /** Unlock audio in a user gesture before an asynchronous outcome. */
  prepare() { if (allowed()) void prepareAudio() },
  /** Scoped suppression: release in finally or effect cleanup. */
  suppress() {
    const token = Symbol()
    blockers.add(token)
    silenceAudio()
    return () => { blockers.delete(token) }
  },
}
