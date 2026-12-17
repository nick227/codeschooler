// Original synthesized UI cues. No audio files, network requests or third-party sounds.
export type LearningSound = 'run' | 'submit' | 'next' | 'module-complete' | 'correct' | 'incorrect'
type Note = { frequency: number; at: number; duration: number; endFrequency?: number; wave?: OscillatorType; level?: number }

const cues: Record<LearningSound, readonly Note[]> = {
  run: [{ frequency: 440, endFrequency: 620, at: 0, duration: .085, wave: 'triangle' }],
  submit: [{ frequency: 523.25, at: 0, duration: .085 }, { frequency: 659.25, at: .065, duration: .10 }],
  next: [{ frequency: 587.33, endFrequency: 783.99, at: 0, duration: .12 }],
  'module-complete': [
    { frequency: 523.25, at: 0, duration: .16 },
    { frequency: 659.25, at: .105, duration: .17 },
    { frequency: 783.99, at: .21, duration: .18 },
    { frequency: 1046.50, at: .32, duration: .30, level: .75 },
  ],
  correct: [{ frequency: 659.25, at: 0, duration: .12 }, { frequency: 880, at: .075, duration: .16 }],
  incorrect: [{ frequency: 349.23, at: 0, duration: .11 }, { frequency: 293.66, at: .075, duration: .14 }],
}

let context: AudioContext | undefined
let active: { bus: GainNode; end: number } | undefined
let pendingId = 0

/** Call during the learner's gesture, before awaiting a network response. */
export async function prepareLearningAudio(): Promise<AudioContext | undefined> {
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

export function playLearningSound(sound: LearningSound) {
  const id = ++pendingId
  void prepareLearningAudio().then((audio) => {
    if (!audio || id !== pendingId) return
    try {
      const now = audio.currentTime
      // Fade the previous cue if another action arrives before it finishes.
      if (active && active.end > now) {
        active.bus.gain.cancelScheduledValues(now)
        active.bus.gain.setTargetAtTime(0, now, .008)
      }
      const bus = audio.createGain()
      bus.gain.value = .075
      bus.connect(audio.destination)
      const notes = cues[sound]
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
      active = { bus, end }
    } catch {
      // Unsupported or interrupted audio must not block an action.
    }
  }).catch(() => undefined)
}
