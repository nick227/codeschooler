# Sound effects

All application sound effects live in `apps/web/src/audio/`. Use the typed public API, not Web Audio in a feature component.

```ts
import { sfx } from '@/audio'

sfx.emit('challenge.run')
sfx.prepare() // only if the first result is async, in the initiating gesture
sfx.emit('knowledge.correct')
```

Add a semantic event to `soundEvents` in `sounds.ts`, then emit it from a user action or a confirmed fresh result. Reuse an existing sound wherever possible. The registry contains original synthesized notes, not media assets. Use `sfx.play(id)` for preview or intentional direct playback only.

Preferences live in the profile, are stored locally and are independent of speech. In development the same panel exposes all sounds for auditioning. The engine handles visibility, mute, volume, duplicate events, priority and overlap. Use `sfx.suppress()` during speech or recording and always call its returned release function in cleanup/finally.

Don't emit from automatic preview refresh, autosave, initial data hydration or restored progress. Don't interpret network errors as incorrect answers. Timer expiry and award events are reserved until an authoritative transition exists; don't infer an award from loading the profile. A recording-start sound is reserved rather than playing into the microphone. Stop feedback plays only after recognition finishes. No sound should replace existing text/visual feedback.

Tests: `pnpm --filter web test`; use the development profile playground for audible verification.
