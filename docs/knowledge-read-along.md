# Knowledge read-along

Knowledge reads authored prose only, on explicit Play. A sentence is the unit of navigation. The shared speech output provider handles voice generation; the narration controller owns playback order, cancellation and selection. Browser speech has no dependable duration/seek API, so Pause preserves the selected sentence and Resume starts it again. Clicking another sentence while playing restarts there; choosing a sentence while paused changes the resume position. Text selection remains available. No microphone, auto-play, paid requests or new account requirements are introduced.

## Future hosted audio

The SpeechOutput contract carries an optional source identity (published lesson ID, revision, and stable segment ID) alongside text, voice and rate. It supports a hosted implementation without tying the Knowledge UI to an audio vendor. A later ElevenLabs adapter should use server-side credentials, generate narration only from allowlisted published lesson prose, and cache audio by content revision/hash, voice, language and model. Prefer a single asset per lesson with verified alignment to the same sentence IDs, or cache segments if alignment is unavailable. Normalize provider timing into segment positions. Use actual audio duration and time-based seek only when the provider can supply it. The current native provider remains the fallback. Do not transmit user responses or secrets and do not generate paid audio on page load. Rate limits, budget, retention, signed URLs and failure/fallback behavior belong to the hosted integration, not this release.

## Verification

Deterministic fake-provider tests cover playback, pause/resume, navigation cancellation, and prose-only reading. Native voice availability, pronunciation, mobile gesture behavior and real-device playback should also be checked manually.
