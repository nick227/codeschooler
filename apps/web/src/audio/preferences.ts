export type SoundPreferences = { enabled: boolean; volume: number }
const KEY = 'codeschooler:sfx:v1'
const defaults: SoundPreferences = { enabled: true, volume: 30 }
export function normalizePreferences(value: unknown): SoundPreferences {
  if (!value || typeof value !== 'object') return { ...defaults }
  const raw = value as Partial<SoundPreferences>
  return {
    enabled: typeof raw.enabled === 'boolean' ? raw.enabled : defaults.enabled,
    volume: typeof raw.volume === 'number' && Number.isFinite(raw.volume) ? Math.min(100, Math.max(0, raw.volume)) : defaults.volume,
  }
}
function load(): SoundPreferences {
  try { return normalizePreferences(JSON.parse(localStorage.getItem(KEY) ?? 'null')) } catch { return { ...defaults } }
}
let preferences = load()
const listeners = new Set<() => void>()
export const getSoundPreferences = () => preferences
export function subscribeSoundPreferences(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}
export function setSoundPreferences(patch: Partial<SoundPreferences>) {
  preferences = normalizePreferences({ ...preferences, ...patch })
  try { localStorage.setItem(KEY, JSON.stringify(preferences)) } catch { /* optional persistence */ }
  listeners.forEach((listener) => listener())
}
if (typeof window !== 'undefined') window.addEventListener('storage', (event) => {
  if (event.key === KEY || event.key === null) {
    preferences = load()
    listeners.forEach((listener) => listener())
  }
})
