import { describe, expect, it } from 'vitest'
import { normalizePreferences } from './preferences'
import { sounds, soundEvents, type Note } from './sounds'
import { sfx } from './sfx'

describe('sound registry', () => {
  it('maps every semantic event to a valid cue', () => {
    for (const sound of Object.values(soundEvents)) expect(sounds[sound].length).toBeGreaterThan(0)
    expect(soundEvents['challenge.next']).toBe(soundEvents['knowledge.next'])
  })
  it('keeps cues brief, audible and safely enveloped', () => {
    for (const notes of Object.values(sounds) as readonly (readonly Note[])[]) {
      for (const note of notes) {
        expect(note.frequency).toBeGreaterThan(0)
        expect(note.duration).toBeGreaterThan(.009)
        expect(note.at + note.duration).toBeLessThan(1)
      }
    }
  })
  it('normalizes invalid and out-of-range preferences', () => {
    expect(normalizePreferences(null)).toEqual({ enabled: true, volume: 30 })
    expect(normalizePreferences({ enabled: false, volume: 150 })).toEqual({ enabled: false, volume: 100 })
    expect(normalizePreferences({ volume: -1 }).volume).toBe(0)
    expect(normalizePreferences({ volume: NaN }).volume).toBe(30)
  })
  it('is safe to invoke while suppressed', () => {
    const release = sfx.suppress()
    expect(() => sfx.emit('challenge.run')).not.toThrow()
    release()
  })
})
