import { useSyncExternalStore } from 'react'
import { getSoundPreferences, setSoundPreferences, subscribeSoundPreferences } from './preferences'
export function useSoundPreferences() {
  return [useSyncExternalStore(subscribeSoundPreferences, getSoundPreferences, getSoundPreferences), setSoundPreferences] as const
}
