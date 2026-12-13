# Research — Browser speech for Interview V2

**Date:** 2026-12-13 · **Feeds:** `docs/25-interview-v2-spec.md` (voice architecture, I09/I10)

## Question

Can a virtual interview speak its questions and capture spoken answers
using only browser-native APIs in Chrome and Firefox? What fallbacks,
capability checks and privacy disclosures do we need?

## Findings

### Speech synthesis (`window.speechSynthesis`)

- Shipped in every current desktop browser we target (Chrome, Edge, Firefox,
  Safari). Voices come from the operating system or the browser, so the voice
  list, quality and languages differ by device.
- `speechSynthesis.getVoices()` can be empty on first call in Chromium; the
  list arrives with the `voiceschanged` event. Detect voices asynchronously
  and treat "no voices" as "synthesis unavailable".
- Firefox on Linux depends on speech-dispatcher voices; some installs have none.
- Long utterances have historically been cut off or paused in some Chromium
  builds. We speak sentence-sized chunks and queue them. This keeps
  cancel/skip responsive in every case.
- No network or permission is required. Nothing leaves the device from our
  side.

### Speech recognition (`SpeechRecognition` / `webkitSpeechRecognition`)

| Browser | Status | Processing | Notes |
|---|---|---|---|
| Chrome / Edge desktop | Shipped (prefixed `webkitSpeechRecognition` historically; standard name in current builds) | Default may use a **remote service**. On-device mode since Chrome 139 via `processLocally`, `SpeechRecognition.available()` and `install()` | On-device language packs are about 60 MB each. `install()` is gated by the `on-device-speech-recognition` Permissions-Policy |
| Firefox desktop | **Supported since Firefox 160 (Nov 2026)**: "on-device, real-time speech-to-text in 40 languages" | On-device | Release notes do not mention a flag or platform limits. Some third-party pages are out of date and still say it ships behind a flag |
| Firefox Android | Unconfirmed / reported unsupported | — | Treat as unavailable unless detected |
| Safari | Shipped (prefixed) | Platform service | Not a primary target; detected at runtime |

Implications:

1. **Always detect at runtime**; never sniff the browser. Check: constructor
   present → (if supported) `available({ langs, processLocally: true })` →
   decide between local mode, remote mode with disclosure, or text-only.
2. **Prefer on-device**. When only remote browser recognition is available,
   tell the candidate before the first capture that their browser may send
   audio to its vendor's speech service. Let them choose text instead.
3. Recognition quality for code identifiers is weak. Candidates must be able
   to **edit the transcript** before submitting. Spoken answers are only used
   for short responses, never for code or option selection.
4. The microphone permission prompt appears only after an explicit
   "Answer by voice" action, never when the page loads.
5. Real speech cannot be exercised in Playwright CI. CI uses a scripted fake
   provider behind the same interface. Real-device verification in Chrome and
   Firefox is a manual acceptance step in I09/I10, recorded in the MR.

### Hosted transcription fallback (later)

`MediaRecorder` captures a turn-sized audio blob (Opus/WebM). The server
proxies it to a speech-to-text provider and returns text. Audio is held in
memory only for the request and is never written to storage or logs. This
needs explicit consent, a per-user quota and a provider key on the server. It
is optional and off by default.

### Future voices and real-time conversation

ElevenLabs (or similar) synthesis runs server-side: we send text and get
audio back, the key stays on the server, and audio is cached by
(questionRevision, voice) because authored questions repeat. Real-time
conversational interviews (streaming STT, LLM, TTS) are a separate provider
behind the same orchestrator turn boundary. They are not needed for the
deterministic product.

## Sources

- Mozilla, Firefox 160.0 release notes — https://www.firefox.com/en-US/firefox/160.0/releasenotes/
- MDN, `SpeechRecognition.processLocally` — https://developer.mozilla.org/docs/Web/API/SpeechRecognition/processLocally
- MDN, `SpeechRecognition.available()` — https://developer.mozilla.org/docs/Web/API/SpeechRecognition/available_static
- MDN, `SpeechRecognition.install()` — https://developer.mozilla.org/docs/Web/API/SpeechRecognition/install_static
- MDN, Using the Web Speech API — https://developer.mozilla.org/docs/Web/API/Web_Speech_API/Using_the_Web_Speech_API
- Chromium blink-dev, Intent to Ship: On-device Web Speech API — https://groups.google.com/a/chromium.org/g/blink-dev/c/VNOok2dbmHM
- Chromium AI dev preview discussion (Chrome 139 on-device recognition, ~60 MB packs) — https://groups.google.com/a/chromium.org/g/chrome-ai-dev-preview-discuss/c/Rlyc2uAsFCY
- Microsoft Edge docs, Speech recognition API — https://learn.microsoft.com/en-us/microsoft-edge/web-platform/speech-recognition-api
