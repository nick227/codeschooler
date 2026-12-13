# 25 — Interview V2 Specification (I01)

**Date:** 2026-12-13 · **Status:** approved (refinements in §0) · **Supersedes:** the Interview sections of older product docs.
**Research:** [`research/browser-speech.md`](research/browser-speech.md)
**Release report:** [`26-interview-v2-release.md`](26-interview-v2-release.md)

Interview V2 is a virtual technical interview simulator. A candidate picks
or configures an interview. A clearly identified virtual interviewer asks
a planned sequence of mixed-format questions in a meeting-style room. The
candidate answers by choosing, writing code, reviewing code, or speaking or
typing a short response. Afterwards they get a structured review with
explanations and links back into Learn.

It is **not** another exercise catalog. Questions and coding challenges come
from reusable banks; an interview is a *composition* of them.

---

## 0. Approved decisions and refinements

Approved for implementation. This section overrides anything below that
disagrees with it.

**Locked decisions**
- Interviews award **no XP and no mastery** in the initial release.
- Anonymous sessions stay **on the device** until the candidate chooses
  "Save to account". The server then re-evaluates every response before
  storing it.
- **JavaScript** is the only executable coding language. Other languages and
  technologies get conceptual, code-interpretation, code-review and
  discussion questions, with no runtime.
- The text-only pilot (I02–I08) is an internal acceptance milestone.
  Browser-native speech (I09–I10) is part of the initial public release.
- No paid AI, hosted transcription or ElevenLabs during I02–I13. Their
  boundaries exist as interfaces with deterministic or null
  implementations, and I14–I19 fill them in.

**Two roles: Interviewer and Coach**

| | Interviewer | Coach |
|---|---|---|
| Purpose | Conducts the interview | Teaches from the candidate's performance |
| Says | Introductions, questions, clarifications, examples, constraints, coding assignments, acknowledgements, transitions, follow-ups, conclusion | Explanations, correct answers, key points covered or missed, misconceptions, model answers, code-review notes, what to study next |
| Never | Reveals answers or grades during a Mock interview | Asks interview questions or changes the plan |
| Source today | Authored script lines (`conversation.yaml`, blueprints, items) | Authored explanations, key points, misconceptions and model answers, plus deterministic key-point coverage |
| Future AI | `InterviewerDialogue` provider rephrases lines and generates follow-ups inside the orchestrator's turn boundary | `CoachProvider` adds feedback and a conversational review chat |

The roles share the conversation record, speech output and storage, but
they are separate modules with separate message speakers (`interviewer`,
`coach`, `candidate`, `event`).

**Modes**
- **Guided interview:** after each answer, the Coach adds a short message
  to the conversation (correct or not, the explanation, and key points
  covered or missed). Hints are allowed.
- **Mock interview:** the Interviewer only acknowledges answers neutrally.
  Coaching waits for the review. Hints are still available, and each one is
  recorded and shown in the review.

**Conversational architecture**
- The session is a **conversation**, not a series of screens. A pure
  orchestrator (`packages/interview-engine`) turns
  `(state, candidate event, evaluation result)` into the next state and new
  conversation entries. It runs in the browser for responsiveness; the
  server holds the authoritative plan and results.
- **Authored dialogue:**
  - an introduction per blueprint
  - section transitions
  - acknowledgements per result, picked deterministically from a seeded list
  - clarifications, examples and constraints per item, with defaults per
    format
  - follow-up questions
  - a conclusion
- **Candidate requests:** *Repeat*, *Clarify*, *Example*, *Constraints* and
  *Hint*. Each one is recorded as a candidate entry and answered with an
  Interviewer entry.
- **Deterministic branching:** an item's `followUps` fire on structured
  results: `correct`, `incorrect`, `partial`, `answered`,
  `selected:<optionId>`, and for coding, `passed` / `failed`. Follow-up
  items are declared in content and planned with the session. The server
  accepts a follow-up response only if the plan lists it.
- **Conversation record:** a chronological list of entries
  `{speaker, kind, text, itemId?, at}`. Kinds include `question`,
  `clarification`, `hint`, `answer`, `acknowledgement`, `coaching`,
  `transition`, and events such as `run` and `skip`. It is stored with the
  session (size-capped) and shown as the Transcript tab and in the review.
- **Review conversation:** the review offers a Coach discussion panel. Today
  it answers deterministic requests per question ("Why is this the answer?",
  "Show a stronger answer", "What should I study?") from authored material
  through the same `CoachProvider` interface that the AI Coach will
  implement in I15–I16.

**Interface**
- The catalog keeps the shared two-column layout. The room uses Run / Submit
  / Next for coding, and Submit / Next elsewhere. The coding activity reuses
  the Learn `EditorSurface`, browser runner and Judgment.
- The interviewer tile shows only initials, name and title, with no
  decorative avatar.

**Data model adjustment:** `InterviewResponse` is unique per
`(sessionId, itemId)`, because an item appears at most once per plan,
follow-ups included. The session stores `transcript` as JSON.

---

## 1. Current infrastructure and reuse audit

| Area | What exists | Verdict for Interview V2 |
|---|---|---|
| Knowledge question schema (`content-schema/question.ts`) | Discriminated union: `multiple-choice`, `multiple-select`, `predict-output`, `identify-bug`, `choose-better-implementation`, `true-false`, `ordering`, `matching`. Each has `answer` and `explanation` | **Reuse unchanged** as the core of the interview choice formats. **Extend** (wrapper, not edit) with a `code` snippet, seniority and interview tags (§3) |
| Knowledge content (55 quiz sets, about 217 questions, all JavaScript) | Mostly multiple-choice / true-false, inline code in backticks | **Reuse by reference** (`knowledge:<quizSetId>/<questionId>`). Never copy |
| Learner-safe projection (`toPublicQuestion`, `getChallengePublic`, ADR 0002) | Strips answers, explanations, hints and fixtures | **Reuse unchanged.** Explanations are released only after an answer is recorded |
| Knowledge evaluation (`KnowledgeService.answerMatches`) | Pure comparison per question type | **Extract** the pure matcher into `packages/evaluators` and reuse it |
| Knowledge submission (`KnowledgeService.submit`) | Writes `QuestionAttempt`, `LearningEvidence`, mastery; quiz completion is derived from correct attempts | **Do not reuse.** Interview answers must not complete Knowledge quizzes (§4) |
| Knowledge quiz page (`KnowledgeQuizPage.tsx`) | Simple choice renderer | **Extract** option-list rendering into shared components; the room needs its own layout |
| Learn challenges (266, incl. 109 LeetCode with `pattern:` / `difficulty:` / `progression:` tags) | Projection, client Judgment (Worker / DOM iframe), hint ladder via `/assistant/hint` | **Reuse by reference** for live coding. The tags make them selectable by difficulty and pattern |
| Challenge workspace editor (CodeMirror 6, diagnostics, Run) | `ChallengeWorkspace` bundles Learn chrome, draft persistence and Submit/XP | **Extend:** factor the editor + run surface out of Learn chrome; interview code must use its **own draft namespace** so Learn drafts are never overwritten |
| Execution → Judgment → Submission (ADR 0001) | Shared Judgment in `packages/evaluators`; QuickJS authority in `AuthoritativeEvaluationService.check` | **Reuse Execution + Judgment unchanged**; add an **interview Submission** that calls `check()` but never `ProgressService.submitAttempt` |
| Projects V2 workspace + `virtual:server` | Multi-file editor, preview, file-tree, authoritative multi-file evaluation | **Reuse later** (I08+/V2.1) for advanced assignments: "debug this app", "review these files", "add an endpoint". Needs a read-only/review mode and a session-scoped snapshot key |
| YAML authoring + `content:gate` | Zod schemas, structural/pedagogical/behavioral gates, `content:new` | **Extend** with interview banks, taxonomy and blueprints, plus their validator rules |
| Auth, sessions, anonymous merge | Cookie sessions; merge for drafts/progress/project drafts | **Reuse.** Interview history needs sign-in; anonymous sessions stay local (§4) |
| Progress / XP / mastery / evidence | Server-authoritative, idempotent | **Not written by interviews in V1** (§4.4) |
| Legacy Interview routes | `/interview/:id` and `/interview/:id/complete` → `LegacyRedirectPage` → `GET /legacy/locations/{id}` | **Preserve.** New routes use reserved first segments (§5.1) |
| Catalog components (`CatalogLayout`, `CatalogTopicNav`, `CatalogItemRow`, `CatalogProgress`) | Shared by Learn, Knowledge, Projects | **Reuse unchanged** for the Interview catalog |
| Telemetry | Source-free, privacy-minimal events | **Reuse**, with new event names; never send transcripts or code |

**Genuinely new infrastructure:**
- interview content types and validator
- session planner
- session orchestrator (state machine)
- `InterviewSession` and `InterviewResponse` tables and API
- the meeting room UI
- speech provider interfaces and browser providers
- an optional, isolated AI feedback service (later)

No new external services are required for the initial release.

---

## 2. Product specification

### 2.1 Entry points ("Mock Interviews")

| Collection type | Examples | How it is built |
|---|---|---|
| Job role | Frontend, Backend, Full Stack, Architect, Data Engineer | Blueprint mixing subjects for the role |
| Programming language | JavaScript, TypeScript, Python, Java, SQL | Blueprint filtered by `language` |
| Technology | React, Angular, Node.js, Docker, AWS | Blueprint filtered by `technology` |
| Technical subject | System design, databases, networking, testing | Blueprint filtered by `subject` |
| Job description | Paste a posting (later, I17) | AI maps it to taxonomy tags and builds a blueprint; deterministic planner selects questions |
| Custom interview | Choose subjects, seniority, duration | Same planner with user-chosen filters |

Every collection draws from the shared banks; nothing is duplicated per role.

### 2.2 Session options

- **Seniority:** junior, mid, senior, staff. Filters by question seniority
  range and changes the format mix: more design and review at senior levels.
- **Length:** short (about 15 min, around 8 questions), standard (about
  30 min, around 15), long (about 45 to 60 min, around 22). Durations are
  targets shown to the candidate, not hard cut-offs.
- **Voice:** interviewer speech on or off; answering by voice on or off
  (default text). Both depend on the capability check.
- **Hints:** allowed (each one is recorded and visible in the review) or off.

### 2.3 Formats and target mix

| Format | Answer | Evaluation | Target share |
|---|---|---|---|
| Multiple choice / multiple select / true-false / ordering / matching | Select | Deterministic | 40–50% |
| Code interpretation (predict output, identify bug) | Select | Deterministic | 15–20% |
| Live coding (Learn challenge reference) | Code | Judgment + QuickJS authority | 15–25% (1–3 per interview) |
| Code review (snippet, select the issues and best fix) | Select (+ optional short note) | Deterministic for selections | 5–10% |
| Short technical response | Text or voice, 1–4 sentences | Self-assessment against authored key points; AI feedback later | ≤ 15% |
| System design scenario | Staged: choose components and trade-offs, then one short justification | Deterministic stages + self-assessment | Senior+ only, ≤ 2 |

Long written answers are intentionally rare. Every short-response and design
item ships with a **model answer and a key-point checklist**, so the review
is educational without AI.

### 2.4 Review

After the session the candidate sees a per-question timeline with their
answer, the correct answer, the explanation, and hints used. There is a
subject breakdown with no XP or leaderboard, and each weak subject has
suggested Learn modules and Knowledge sets. History lists past sessions;
each can be reopened read-only.

---

## 3. Taxonomy and content model

### 3.1 Taxonomy (`content/interview/taxonomy.yaml`)

```yaml
roles:        [{id: frontend, title: Frontend Developer, subjects: [...weights]}, ...]
languages:    [{id: javascript, title: JavaScript, coding: true}, {id: python, title: Python, coding: false}, ...]
technologies: [{id: react, title: React, languages: [javascript, typescript]}, ...]
subjects:     [{id: async, title: Asynchronous JavaScript, skills: [javascript.promises, ...]}, ...]
seniority:    [junior, mid, senior, staff]
```

- Subjects map onto the existing **80 skills and 14 categories**, so
  recommendations can link to Learn and Knowledge without a second skill
  system.
- `coding: false` marks languages that have no runtime yet (all except
  JavaScript today). Their interviews use conceptual and code-interpretation
  formats only, and the catalog says so.

### 3.2 Question bank (`content/interview/banks/<bank>.yaml`)

```yaml
id: bank-js-async
items:
  - id: iq-async-microtask-order          # globally unique; distinct prefix from Learn/Knowledge ids
    revision: 1
    format: choice                         # choice | coding | code-review | short-response | design
    subjects: [async]
    languages: [javascript]
    technologies: []
    seniority: [mid, senior]
    estMinutes: 2
    interviewer: "What does this log, and why?"   # spoken/written prompt
    code: {language: javascript, source: "..."}  # optional snippet, rendered as a block
    question: {type: predict-output, prompt: ..., options: [...], answer: {...}}   # existing QuestionSchema
  - id: iq-async-knowledge-ref
    format: choice
    ref: knowledge:async-promises-check/q3   # reuse an existing Knowledge question
    subjects: [async]; seniority: [junior, mid]
  - id: iq-coding-two-sum
    format: coding
    ref: learn:js-interview-two-sum-hash-001 # Learn challenge; checks and hints come from Learn
    subjects: [algorithms]; seniority: [junior, mid]; estMinutes: 12
  - id: iq-rest-idempotency
    format: short-response
    interviewer: "How would you prevent duplicate payments when a client retries?"
    keyPoints: [idempotency key, unique constraint, safe retry semantics]
    misconceptions: [client-side throttling alone is sufficient]
    modelAnswer: "..."
    followUps: [iq-rest-idempotency-storage]   # authored follow-ups (deterministic)
```

`design` items have ordered `stages`. Each stage is a choice question or
one short response, so a design scenario stays mostly deterministic.

### 3.3 Blueprints (`content/interview/blueprints/<id>.yaml`)

```yaml
id: interview-frontend-javascript
revision: 1
title: Frontend Developer (JavaScript)
collection: {type: role, role: frontend, language: javascript}
seniority: [junior, mid, senior]
lengths: {short: 8, standard: 15, long: 22}
interviewer: {name: Alex, role: Senior Frontend Engineer, intro: "...", outro: "..."}
sections:
  - {title: Warm-up, select: {subjects: [javascript-core], formats: [choice], share: 0.25}}
  - {title: Browser and async, select: {subjects: [dom, async], formats: [choice, code-review], share: 0.35}}
  - {title: Live coding, select: {formats: [coding], count: {short: 1, standard: 2, long: 3}}}
  - {title: Discussion, select: {formats: [short-response], share: 0.15}}
```

### 3.3a Scope (relevance correction)

Each blueprint declares `scope: {languages, technologies}`. The planner only
picks items that are untagged or share a tag with the scope, so a Java
question can't appear in a JavaScript interview, and an Angular question
can't appear in a TypeScript one.

Scopes:
- **Role interviews** cover their stack. Backend and Full Stack add SQL and
  Node.js.
- **Frontend and JavaScript Fundamentals** are framework-neutral.
- **System Design and Cloud** are language-neutral.

Retired items stay resolvable for saved sessions but are never planned.
Rules and tests: `docs/AUTHORING.md`, `packages/learning-engine/src/interview/validation.ts`
and the "interview relevance" tests.

### 3.4 Planner (pure function in `learning-engine`)

`planInterview(blueprint, options, seed) → InterviewPlan` resolves each
section against the banks:
- filters by tags, seniority and the blueprint scope (§3.3a), skipping
  retired items
- fills the most constrained sections first, then swaps items between
  sections to repair any shortfall, and presents steps in section order
- avoids items seen in the candidate's recent sessions (passed in)
- balances subjects
- pins every item's `revision`

The plan is stored with the session, so a resumed or reviewed interview
never changes. The planner is deterministic for a given seed, which makes it
testable.

### 3.5 Validation (`content:gate`)

- **References:** every `ref` resolves (`knowledge:` / `learn:`), and Learn
  references point to coding challenges with fixtures.
- **Ids:** item ids are unique and must not collide with Learn challenge ids
  (legacy `/interview/:id` redirects) or with reserved route words.
- **Taxonomy:** subjects, roles and technologies exist; subject → skill
  mappings exist.
- **Blueprint coverage:** every blueprint can produce a full plan at every
  advertised seniority and length (planner dry run). Under-supplied sections
  fail the gate.
- **Teaching material:** short-response and design items need key points
  and a model answer; choice items need explanations.

---

## 4. Session lifecycle and persistence

### 4.1 States

```
configured → active ⇄ paused → completed
                   ↘ abandoned (timeout/explicit)
```

Within `active`, each question runs this turn cycle:

1. `presenting`: the interviewer speaks or displays the question.
2. `answering`: the candidate answers.
3. `submitted`: the answer is evaluated.
4. `feedback`: brief acknowledgement only; explanations wait for the review
   unless practice mode is on.
5. `next`.

The orchestrator is a pure reducer: (state, event) → state plus effects.
Speech and AI are effects, so they are replaceable and testable.

### 4.2 Data model (Prisma, additive)

```prisma
model InterviewSession {
  id            String   @id @default(cuid())
  userId        String
  blueprintId   String
  blueprintRevision Int
  options       Json      // seniority, length, voice, hints
  plan          Json      // ordered [{itemId, revision, format}]
  status        InterviewStatus  // ACTIVE | COMPLETED | ABANDONED
  currentIndex  Int       @default(0)
  summary       Json?     // per-subject results, computed at completion
  startedAt     DateTime  @default(now())
  completedAt   DateTime?
  @@index([userId, startedAt])
}

model InterviewResponse {
  id          String   @id @default(cuid())
  sessionId   String
  index       Int
  itemId      String
  itemRevision Int
  format      String
  response    Json      // selections | {source} | {text, inputMode: 'text'|'voice', edited: bool}
  result      String    // CORRECT | PARTIAL | INCORRECT | SELF_ASSESSED | SKIPPED
  score       Float?
  hintsUsed   Int       @default(0)
  durationMs  Int
  evaluatedBy String    // DETERMINISTIC | AUTHORITATIVE | SELF | AI
  createdAt   DateTime  @default(now())
  @@unique([sessionId, index])       // idempotent per question
}
```

`InterviewFeedback` (AI, later) is a separate table keyed by response. It is
never merged into `result`.

### 4.3 API (OpenAPI-first, SDK only)

- `GET /interview/catalog`: collections in the shared catalog shape.
- `POST /interview/sessions` → plan. The server plans; the client never
  chooses items.
- `GET /interview/sessions/{id}`: state plus **learner-safe** current item.
- `POST /interview/sessions/{id}/responses`: idempotent per index. Choice
  items are evaluated with the extracted matcher. Coding items get a QuickJS
  `check()` against the referenced Learn challenge. Self-assessed items are
  recorded as stated.
- `POST /interview/sessions/{id}/complete` → summary. After completion,
  `GET /interview/sessions/{id}/review` releases explanations and model
  answers.
- `GET /interview/history`.

### 4.4 Keeping interviews separate from curriculum records

- Interview writes **never** touch `Progress`, `XPEvent`, `Attempt`,
  `Draft`, `ProjectDraft`, `QuestionAttempt` or Knowledge completion. A
  coding question passed in an interview does not complete the Learn
  challenge, and answering a Knowledge-referenced question does not complete
  the quiz.
- Mastery and learning evidence are **not** updated in V1. If we add it
  later, interview results become a distinct, low-weight evidence kind
  (`INTERVIEW`) with its own idempotency key, behind an explicit decision.
- Interview code buffers use `code-trainer:interview-draft:v1:<sessionId>:<index>`,
  never the Learn draft key.
- A DB regression test asserts that a full interview leaves curriculum row
  counts unchanged.

### 4.5 Anonymous use and resume

Anonymous candidates can take interviews. The plan comes from a stateless
`POST /interview/plan`, coding is judged in the browser (immediate feedback
only), and history is kept locally. Signing in offers to save the local
session; the server then re-evaluates coding answers. Authenticated sessions
resume from the server after reload. The current answer buffer is mirrored
locally between submissions.

---

## 5. Meeting-room workspace

### 5.1 Routes

- `/interview`: catalog
- `/interview/setup/:collectionId`: configuration
- `/interview/room/:sessionId`: the room
- `/interview/review/:sessionId`: review
- `/interview/history`

`setup`, `room`, `review` and `history` are reserved: the validator forbids
them as item ids. They are matched before the legacy `/interview/:id`
redirect.

### 5.2 Catalog

The shared two-column `CatalogLayout`:
- **Left column:** grouped collection types (Job roles, Languages,
  Technologies, Subjects, Custom).
- **Right column:** compact rows (title; meta: seniority range · length ·
  formats · "conceptual only" for non-runtime languages; status: Start / Resume).
- **Below:** full-width interview history summary.

No cards, no extra navigation layer. Setup is one short form on its own page,
using catalog typography.

### 5.3 Room layout (desktop)

```
┌ Senior Full Stack Developer · Question 3 of 15 · 12:40 ─────────── End interview ┐
│ ┌ Interviewer ───────────┐ ┌ Activity area (changes with format) ─────────────┐ │
│ │ (A) Alex · Senior Eng. │ │ API architecture                                 │ │
│ │ ● Speaking / Listening │ │ Which approach best prevents duplicate API       │ │
│ │ "Which approach…"      │ │ transactions?                                    │ │
│ │  (caption)             │ │ ○ Client-side request throttling                 │ │
│ ├ You ───────────────────┤ │ ○ Idempotency keys and database constraints      │ │
│ │ Microphone off         │ │ ○ Increasing the request timeout                 │ │
│ └────────────────────────┘ │ ○ Caching every API response                     │ │
│ ┌ Transcript | Code | Settings ┐                                               │ │
│ │ Alex: Which approach…        │                       Hint · Skip · [Submit]  │ │
│ └──────────────────────────────┘ └───────────────────────────────────────────────┘ │
│  [🎙 Mic] [🔊 Audio] [CC Captions]                                                 │
└───────────────────────────────────────────────────────────────────────────────────┘
```

- **Interviewer tile:** initials avatar, name and role, and a state label
  (Speaking, Listening, Waiting). No video, generated faces or animation
  beyond a speaking indicator.
- **Activity area by format:**
  - choice list
  - code block plus choices
  - editor with Run and output (coding)
  - code viewer with selectable issues (review)
  - response box with "Answer by voice" and an editable transcript (short
    response)
  - staged stepper (design)
- **Actions** follow the established hierarchy: Hint and Skip are secondary,
  Submit is primary, and Next appears after submission. Coding adds Run, as
  in Learn.
- **Right tabs:**
  - Transcript: interviewer prompts plus the candidate's submitted text
  - Code: the last coding answer
  - Settings: voice, rate, captions, microphone device
- **Mobile:** a single column with a tab switcher (Interviewer / Activity /
  Transcript), like the Projects workspace.
- **Accessibility:** captions are on by default, every action has a keyboard
  shortcut, and voice is never the only way to do anything.

---

## 6. Voice architecture

Details and sources are in [`research/browser-speech.md`](research/browser-speech.md).

```ts
interface SpeechOutput {           // interviewer voice
  capability(): Promise<{ available: boolean; voices: VoiceInfo[] }>
  speak(text: string, opts: { voiceId?: string; rate?: number }): SpeechHandle  // chunked, cancellable
  cancel(): void
}
interface SpeechInput {            // candidate answers, one turn at a time
  capability(lang: string): Promise<{ available: boolean; local: boolean; requiresDownload?: boolean }>
  startTurn(lang: string, onInterim: (text: string) => void): Promise<TurnResult>  // resolves with final text
  stopTurn(): void
}
```

- **Providers:**
  - `BrowserSpeechOutput` (speechSynthesis)
  - `BrowserSpeechInput` (SpeechRecognition, preferring `processLocally`)
  - `NullSpeech*` (text-only)
  - `FakeSpeech*` (tests)
  - later: `HostedTranscriptionInput` (MediaRecorder → server proxy) and
    `ElevenLabsOutput` (server-generated audio, cached per item revision)
- The orchestrator only sees "interviewer said X" and "candidate turn
  produced text Y". Swapping providers changes nothing else.
- **Turn-based capture:** the microphone opens on "Answer by voice" and
  closes on stop, silence or submit. The final text lands in an editable box,
  and the candidate submits text. We never store raw audio. When the browser
  uses a remote recognizer, a one-time notice says so before the first turn.
- **Text-only is complete:** every interview can be finished with keyboard
  and mouse.

---

## 7. AI integration architecture and cost

**Principle:** AI comments; it never decides. The following stay
deterministic and work without any AI service:
- correctness of choice and coding answers
- session progression
- explanations
- model answers and key-point checklists
- the review itself

| Capability | Trigger | Input | Output (Zod-validated JSON) |
|---|---|---|---|
| Technical feedback | Candidate requests it in review, or once per completed session | Item prompt, authored key points and misconceptions, candidate text | covered / missing key points, misconceptions, one-paragraph feedback |
| Adaptive follow-ups (I16) | After a short response, at most 1–2 per session | Same plus authored `followUps` | Choose an authored follow-up id, or (later) generate one, marked as generated |
| Job description analysis (I17) | Once per pasted posting | Posting text (treated as data) | Taxonomy tags plus seniority → deterministic planner |
| Recommendations | At completion | Per-subject results | Ranking of existing Learn/Knowledge links; without AI, a deterministic rule ranks them |

- **Service boundary:** a server-side `FeedbackService` with a provider
  adapter (default: latest Claude models; a small/fast tier for feedback). It
  is feature-flagged and entitlement-ready for a premium tier. AI output is
  stored in `InterviewFeedback`, never in `InterviewResponse.result`.
- **Request volume:** none during deterministic questions. Feedback is
  batched per session, so about 1 request per interview covers all open
  responses. Results are cached by (item revision, response hash).
- **Cost model:**

  ```
  cost ≈ sessions × open_responses_per_session × (input_tokens × in_rate + output_tokens × out_rate)
  ```

  A typical batch is about 4–6k input tokens and about 1–2k output tokens.
  The real rates and the detailed model are in `docs/27-ai-coach-spec.md`.
  - Controls: per-user daily quotas, maximum response length, a kill switch.
  - Hosted transcription and ElevenLabs are metered separately and are also
    opt-in.
- **Safety:** postings and résumés are untrusted input. They are wrapped as
  data, outputs are schema-validated, there is no tool access, and the data
  is not retained beyond what the candidate saves.

---

## 8. Initial collections

Content today is JavaScript-centred (266 Learn challenges, 109 LeetCode, 217
Knowledge questions), so the first release uses what is genuinely
supported:

| Collection | Formats | Supply today | New authoring needed |
|---|---|---|---|
| JavaScript Fundamentals | choice, interpretation, coding | High (Knowledge + Learn) | Interviewer prompts, code snippets |
| Frontend Developer (JavaScript) | choice, review, coding, short | Good (DOM, async, testing) | Code-review items, 6–10 short responses |
| Data Structures & Algorithms | coding, interpretation | High (LeetCode module) | Complexity / approach choice items |
| Full Stack JavaScript (HTTP, REST, auth, data) | choice, review, short, coding | Medium (Projects concepts) | REST/auth/data items, 1 design scenario |
| Testing Fundamentals | choice, review, coding | Medium | Review items |
| System Design Foundations (senior) | design, short, choice | Low | 4–6 staged scenarios |

Python, Java, SQL, TypeScript, React, Node.js, Docker and AWS follow as
**conceptual + code-interpretation** banks once authored. Live coding for
them needs a language runtime decision, which is out of scope here.

Minimum for release: 6 blueprints, about 250 interview items. Most will be
references or wrappers around existing content, plus about 60 newly authored
review, short-response and design items.

---

## 9. Roadmap and acceptance criteria

**Pilot:** I02–I08 deliver one end-to-end text-only interview (Frontend
JavaScript, standard length) before voice and breadth.

| MR | Deliverable | Acceptance |
|---|---|---|
| I02 | Content model + banks | Zod schemas; `knowledge:` / `learn:` refs resolve; gate rules (§3.5) with negative tests; 1 seed bank |
| I03 | Taxonomy | `taxonomy.yaml`; subject → skill links validated; non-runtime languages flagged |
| I04 | Catalog + setup | Shared two-column catalog, e2e geometry parity with Learn; setup form; legacy `/interview/:id` redirects still pass |
| I05 | Sessions + persistence | Prisma models (additive), planner (seeded, unit-tested), API + SDK, idempotent responses, resume; DB test proves no curriculum rows are written |
| I06 | Meeting room shell | Layout, interviewer tile, transcript, progression, keyboard/mobile; text-only flow end to end |
| I07 | Mixed formats | Choice / interpretation / review / short-response / design renderers; learner-safe until answered; explanations in review |
| I08 | Coding workspace | Editor + Run in the room with a separate draft namespace; QuickJS-authoritative interview Submission; Learn draft and progress untouched (test). **Pilot complete** |
| I09 | Browser TTS | `SpeechOutput` + browser provider; chunking, cancel and skip; capability detection; manual Chrome/Firefox verification recorded |
| I10 | Browser STT | `SpeechInput` + browser provider; on-device preferred; remote notice; editable transcript; no audio stored; fake provider in CI |
| I11 | Review + history | Timeline, explanations, subject breakdown, recommendations, history list, delete session |
| I12 | Initial collections | The six blueprints in §8 pass the planner dry run at every length and seniority |
| I13 | Release acceptance | Full regression (Learn/Projects/Knowledge e2e), security tests (§10), Chrome + Firefox, CI green |
| I14 | Hosted transcription (opt-in) | Server proxy, consent, quota, no audio retention (test) |
| I15 | AI technical feedback (spec: docs/27) | `CoachService`, schema validation, batching, cache, quotas, kill switch; deterministic results unchanged (test) |
| I16 | Adaptive follow-ups | Authored follow-ups first; generated ones clearly marked; bounded per session |
| I17 | Job-description interviews | Posting → tags → deterministic plan; prompt-injection tests |
| I18 | ElevenLabs voices | Server-side synthesis, cached audio, key isolation, fallback to browser TTS |
| I19 | Real-time conversation | Streaming provider behind the same orchestrator turn boundary; optional premium |

---

## 10. Security, privacy and regression requirements

**Privacy**
- The microphone is requested only after an explicit action, never stored
  or enabled by default.
- Raw audio is never persisted or logged. Transcripts are stored only as
  submitted text.
- History is user-deletable, including responses and transcripts.
- Telemetry carries event names and timings only, never transcripts, code or
  postings.
- Remote recognition, hosted transcription and AI feedback each require
  clear disclosure or opt-in.

**Integrity**
- The server plans sessions and holds the plan.
- Answers, explanations and model answers are never in the client before a
  response is recorded (learner-safe projection).
- Signed-in coding results are evaluated in the server's QuickJS
  authority; any client pass count is ignored and never stored.
- Anonymous (local) interviews are practice only and are never persisted on
  the server, so their coding answers are checked in the browser sandbox,
  the same trust model as anonymous Learn. The public interview endpoints
  never execute learner code (`evaluatedBy: browser`). Saving a local
  interview to an account re-evaluates every response in QuickJS.
- Answer options, ordering items and matching choices are shuffled in the
  projection, seeded by plan and item, so authored order never reveals the
  answer and the room and review agree.
- Responses are idempotent per (session, item), and late or duplicate
  submissions are rejected.

**Isolation**
- Interview code runs in the existing Worker, opaque iframe and QuickJS
  sandboxes with the same caps.
- AI and speech providers run server-side or in the browser only. Keys never
  reach the client.

**AI safety**
- Untrusted text is wrapped as data, outputs are schema-validated, and
  there is no tool use.
- AI output is never used to change scores or progression (test).

**Regression**
- Existing Learn, Projects, Knowledge and catalog e2e suites stay green.
- Legacy `/interview/:id` redirect tests stay green.
- A DB test: a full interview leaves `Progress`, `XPEvent`, `Attempt`,
  `Draft`, `ProjectDraft`, `QuestionAttempt` and mastery counts unchanged.
- The Learn draft for a challenge is untouched after the same challenge is
  answered in an interview.
- Planner determinism and coverage tests; gate negative tests for broken
  refs and id collisions.
- Playwright runs the room in Chromium and Firefox with fake speech
  providers. Real speech is verified manually per §6.

---

## Decisions

All four I01 decisions were approved, with the refinements recorded in §0.
