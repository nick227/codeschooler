import { sfx, sounds, type SoundId } from './index'
import { useSoundPreferences } from './useSoundPreferences'

export function SoundSettings() {
  const [preferences, setPreferences] = useSoundPreferences()
  return (
    <section className="profile-section ui-stack" aria-label="Sound settings">
      <h2 className="section-title">Sound effects</h2>
      <label><input type="checkbox" checked={preferences.enabled} onChange={(event) => setPreferences({ enabled: event.target.checked })} /> Enable sound effects</label>
      <label className="ui-stack">
        <span>Volume: {preferences.volume}%</span>
        <input type="range" min={0} max={100} step={5} value={preferences.volume} disabled={!preferences.enabled} onChange={(event) => setPreferences({ volume: Number(event.target.value) })} />
      </label>
      <div><button type="button" className="secondary-button" disabled={!preferences.enabled} onClick={() => sfx.play('correct')}>Preview sound</button></div>
      {import.meta.env.DEV ? (
        <details>
          <summary>Developer sound playground</summary>
          <div className="ui-cluster">
            {(Object.keys(sounds) as SoundId[]).map((id) => (
              <button key={id} type="button" className="secondary-button" onClick={() => sfx.play(id)}>{id}</button>
            ))}
          </div>
        </details>
      ) : null}
    </section>
  )
}
