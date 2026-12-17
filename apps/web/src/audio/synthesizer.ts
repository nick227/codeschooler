import { sounds, type Note, type SoundId } from './sounds'

let context: AudioContext | undefined
let active: { bus: GainNode; end: number; priority: number } | undefined
let pendingId = 0

/** Call during the learner's gesture, before awaiting a network response. */
export async function prepareAudio(): Promise<AudioContext | undefined> {
  try {
    if (typeof window === 'undefined' || !window.AudioContext) return
    if (!context || context.state === 'closed') context = new window.AudioContext()
    if (context.state !== 'running') await context.resume()
    return context.state === 'running' ? context : undefined
  } catch {
    // Audio is optional feedback and must never interrupt learning.
    return undefined
  }
}

export function synthesize(sound: SoundId, volume: number, priority: number, allowed: () => boolean) {
  if (!allowed()) return
  if (active && context && active.end > context.currentTime && active.priority > priority) return
  const id = ++pendingId
  void prepareAudio().then((audio) => {
    if (!audio || id !== pendingId || !allowed()) return
    try {
      const now = audio.currentTime
      // Fade the previous cue if another action arrives before it finishes.
      if (active && active.end > now) {
        active.bus.gain.cancelScheduledValues(now)
        active.bus.gain.setTargetAtTime(0, now, .008)
      }
      const bus = audio.createGain()
      bus.gain.value = .25 * volume / 100
      bus.connect(audio.destination)
      const notes: readonly Note[] = sounds[sound]
      let remaining = notes.length
      let end = now
      for (const note of notes) {
        const start = now + note.at
        const stop = start + note.duration
        end = Math.max(end, stop)
        const oscillator = audio.createOscillator()
        const envelope = audio.createGain()
        oscillator.type = note.wave ?? 'sine'
        oscillator.frequency.setValueAtTime(note.frequency, start)
        if (note.endFrequency) oscillator.frequency.exponentialRampToValueAtTime(note.endFrequency, stop)
        envelope.gain.setValueAtTime(0, start)
        envelope.gain.linearRampToValueAtTime(note.level ?? 1, start + .009)
        envelope.gain.exponentialRampToValueAtTime(.001, stop)
        oscillator.connect(envelope)
        envelope.connect(bus)
        oscillator.onended = () => {
          oscillator.disconnect()
          envelope.disconnect()
          if (--remaining === 0) {
            bus.disconnect()
            if (active?.bus === bus) active = undefined
          }
        }
        oscillator.start(start)
        oscillator.stop(stop + .01)
      }
      active = { bus, end, priority }
    } catch {
      // Unsupported or interrupted audio must not block an action.
    }
  }).catch(() => undefined)
}

export function silenceAudio() {
  pendingId++
  if (!active || !context) return
  try {
    active.bus.gain.cancelScheduledValues(context.currentTime)
    active.bus.gain.setTargetAtTime(0, context.currentTime, .008)
  } catch { /* optional feedback */ }
  active = undefined
}
