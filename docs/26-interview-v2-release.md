# Interview V2 — initial release report (I01–I13)

**Status:** released on `main`; I14–I19 are next.
**Spec:** [`25-interview-v2-spec.md`](25-interview-v2-spec.md) ·
**Research:** [`research/browser-speech.md`](research/browser-speech.md)

Interview is now a virtual technical mock interview, not an exercise
catalog. A named interviewer runs a conversation: introductions, section
transitions, acknowledgements, follow-ups and a close. The candidate can
ask for repetition, clarification, examples, constraints and hints, and can
answer choice, code-reading, code-review, discussion, design and live coding
questions. The interview works fully as text; browser speech is optional.

## 1. What shipped

| MR | Commit | Delivered |
|---|---|---|
| I01 | `2b0930e` | Research and specification; approved with refinements (§0 of the spec) |
| I02–I03 | `e6e44a4` | Interview content model, reusable banks, taxonomy, gate rules |
| I05 | `a7e54f5` | Seeded planner, Judgment, sessions API and persistence, SDK |
| I04, I06–I08 | `96ed9b3` | Catalog, setup, meeting room, all formats, live coding, review, history — **text-only pilot** |
| I09–I10 | `cfcfa92`, `3468412` | Browser speech: interviewer voice and spoken answers |
| I11 | `96ed9b3`, I13 commit | Review timeline, Coach discussion, subject breakdown, recommendations, history with delete, save to account |
| I12 | `f1b23cc` | Fifteen collections, about 130 new authored items, shuffled answer options |
| I13 | this commit | Acceptance, anonymous-execution hardening, documentation |

### Architecture

- **Content** (`content/interview/`): `taxonomy.yaml`, `conversation.yaml`,
  `banks/*.yaml`, `blueprints/*.yaml`, validated by
  `packages/content-schema/src/interview.ts`. Banks *reference* Knowledge
  questions (`knowledge:<id>`) and Learn challenges (`learn:<id>`), so nothing
  is duplicated. `pnpm content:gate` resolves every reference and dry-runs
  every blueprint at every advertised seniority, length and custom subject.
- **Planner and projection** (`packages/learning-engine/src/interview/`):
  deterministic, seeded and subject-balanced, avoiding recently seen items.
  The learner-safe script carries no answers, explanations, key points,
  model answers or hints, and shuffles options per plan.
- **Orchestrator** (`packages/interview-engine`): a pure reducer over
  (script, state, event). The **Interviewer** (`InterviewerDialogue`) and
  the **Coach** (`CoachProvider`) are separate providers with separate
  responsibilities. Guided interviews coach during the session; mock
  interviews defer the Coach to the review. A future AI interviewer or AI
  Coach replaces a provider; the orchestrator, branching and scoring stay
  deterministic.
- **Judgment** (`apps/server/src/services/InterviewService.ts`): choice
  answers deterministically; short responses and design wrap-ups by
  key-point coverage; live coding with the existing evaluators.
  `matchQuestionAnswer` and `keyPointCoverage` live in `packages/evaluators`,
  and Knowledge now uses the same matcher.
- **Persistence**: Prisma `InterviewSession` and `InterviewResponse`
  (additive; cascade-deleted with the session). Responses are idempotent
  per (session, item). Transcripts sync with debounced writes (1.5 s, flushed
  on page hide). Interview drafts use their own local keys.
- **Speech** (`apps/web/src/features/interview/speech/`): `SpeechOutput` and
  `SpeechInput` interfaces with browser, null and fake providers selected in
  one place (`providers.ts`), which is where hosted transcription (I14) and
  ElevenLabs (I18) will plug in.

### Collections (378 items: 140 authored, 123 Knowledge, 115 Learn)

| Collection | Group | Seniority | Questions (short / standard / long) | Live coding |
|---|---|---|---|---|
| Frontend Developer (JavaScript) | Job role | junior–senior | 7 / 14 / 20 | yes |
| Full Stack Developer (JavaScript) | Job role | junior–senior | 6 / 12 / 17 | yes |
| Backend Developer (Node.js) | Job role | junior–senior | 6 / 11 / 15 | yes |
| Data Engineer (SQL) | Job role | junior–senior | 5 / 8 / 12 | yes (JavaScript) |
| JavaScript Fundamentals | Language | junior–mid | 7 / 12 / 18 | yes |
| TypeScript Concepts | Language | junior–senior | 4 / 6 / 7 | no |
| Python Concepts | Language | junior–senior | 5 / 6 / 8 | no |
| Java Concepts | Language | junior–senior | 4 / 6 / 7 | no |
| React | Technology | junior–senior | 5 / 8 / 11 | yes (JavaScript) |
| Angular | Technology | junior–senior | 5 / 7 / 9 | no |
| Cloud & DevOps (Docker, AWS) | Technology | junior–senior | 4 / 6 / 8 | no |
| Data Structures & Algorithms | Subject | junior–senior | 5 / 9 / 13 | yes (LeetCode) |
| Testing Fundamentals | Subject | junior–senior | 5 / 9 / 11 | yes |
| System Design Foundations | Subject | mid–staff | 4 / 7 / 10 | no (staged design) |
| Custom Interview | Custom | junior–senior | 5 / 7 / 8 | depends on subjects |

Follow-up questions add to these counts when they fire.

## 2. Decisions honoured

- **No XP, mastery or curriculum completion.** A database test and the I13
  acceptance run both confirm that interviews write no `Attempt`,
  `Progress`, `XPEvent`, `MasteryRecord`, `LearningEvidence`,
  `QuestionAttempt` or `Draft` rows. The review says results are practice
  only.
- **Anonymous interviews stay local** until the candidate chooses Save to
  account.
- **JavaScript is the only executable language.** TypeScript, Python, Java,
  SQL, Angular, Docker and AWS have concept, code-reading, code-review and
  discussion questions only.
- **No paid AI, hosted transcription or ElevenLabs dependency.**
- **Catalog:** the shared two-column `CatalogLayout`, with no cards.
  Recent interviews sit in a footer below overall progress.

## 3. Changes made during acceptance

- **Anonymous coding answers no longer run on the server.** The public
  endpoints (`POST /interview/evaluations`, `POST /interview/reviews`) used
  to execute learner code in QuickJS for unauthenticated callers. That gave
  anyone a way to spend server CPU, and the existing architecture only runs
  the authority on authenticated paths. Anonymous coding answers are now
  checked in the browser Worker, the same trust model as anonymous Learn,
  and recorded as `evaluatedBy: browser`. Signed-in sessions, and saving a
  local interview to an account, still re-evaluate in QuickJS and ignore any
  client claim; client check results are never stored. A unit test proves
  the public path never executes code.
- **Answer options are shuffled.** 114 of 115 authored choice questions
  listed a correct option first. The projection now shuffles options,
  ordering items and matching choices. The shuffle is seeded by plan and
  item, so the room and the review always agree, and an ordering question
  never starts already solved. A test caps "correct option first" below 60%
  across every blueprint.
- **Model answers must pass their own checklist.** Two items' model answers
  missed a key point. A test now fails when that happens.
- **Speech capability check.** `SpeechRecognition.available()` crashes the
  renderer in Playwright's Chromium headless shell; full Chromium 151
  answers `downloadable`. Page load now only checks that a recognizer exists.
  The on-device check runs once the candidate turns on voice answers, and
  times out after 2.5 s rather than hanging.
- **History refresh.** Deleting an on-device interview didn't refresh the
  list, because device storage isn't reactive. Fixed, with an e2e test.

## 4. Test results

| Check | Result |
|---|---|
| `pnpm check` (content gate, content authoring, SDK, typecheck, lint, unit, build, e2e) | Pass |
| Evaluators | 721 |
| Server (including database-backed interview tests) | 455 pass, 15 fixture tests skipped by design |
| Learning engine | 48 |
| Web unit | 46 (including 6 speech tests) |
| Interview engine (orchestrator) | 12 |
| Playwright | 58 (Chromium for all suites, plus Firefox for Projects and Interview) |
| Content gate | Pass; 33 non-blocking findings, all pre-existing Learn baseline items |

### Browser acceptance

Automated, Chromium 151 and Firefox 153 (Playwright builds):
- catalog geometry
- an anonymous mock interview with live coding, a follow-up and a review
- resume after reload
- delete from history
- the narrow-screen room
- the voice flow with the fake provider: interviewer speech, an explicit
  microphone action, the notice before remote recognition, an editable
  spoken answer, and mute

Against the real API and MySQL, both browsers (scripted run on an isolated
server):
- a signed-in session, resumed after reload and opened from a second device
- ending early, with the review served from the server
- history
- an anonymous interview saved to an account after signing in
- delete removing the session (404 afterwards)
- a database check: interview rows present, no curriculum rows
- test accounts removed afterwards

Speech capability as detected:

| | Chromium 151 (Playwright) | Firefox 153 (Playwright) |
|---|---|---|
| `speechSynthesis` | present, 0 voices on this Linux host | present, 0 voices |
| `SpeechRecognition` | present, `available()` → `downloadable` | absent |

With no voices the interviewer stays text-only and says so in the Voice
settings. Firefox 153 has no recognizer, so voice answers are disabled there
with an explanation; the research notes Firefox 160 adds on-device
recognition, which the runtime detection will pick up without code changes.
**Real microphone and speaker checks on consumer Chrome and Firefox could
not be run in this environment.** They remain a manual release step (spec
§6).

## 5. Limitations

- **Content depth.** Language and technology collections without live
  coding are short (four to eight questions at "long"). JavaScript
  Fundamentals isn't offered at senior level, and the Custom interview offers
  seven subjects: the ones with enough questions at every seniority and
  length. Both limits come from the gate's coverage dry run, not guesses.
- **Short responses are scored by key-point terms**, which is generous to
  keyword lists and harsh to unusual phrasing. The Coach shows the
  checklist and a model answer, and AI feedback (I15) is the planned
  improvement.
- **Anonymous coding results come from the browser** and are practice only.
  They are re-checked authoritatively on Save to account.
- **Speech:** browser voices vary by operating system; some Linux installs
  have none. Recognition availability varies by browser, and Chrome may use
  a remote service unless on-device recognition is confirmed (the candidate
  is told first). Spoken input is offered for discussion questions only.
- **Flaky test (pre-existing).** One QuickJS test
  (`AuthoritativeEvaluationService` "grades authored checks") failed once
  under the full parallel `pnpm check` load and passed on every rerun. It
  likely needs a longer time budget under load.

## 6. Ready for I14–I19

| Next | Boundary in place |
|---|---|
| I14 Hosted transcription | `SpeechInput` interface; providers chosen in `speech/providers.ts`; audio never stored today |
| I15 AI technical feedback | `CoachProvider` interface; review "Discuss with Coach" thread already conversational; deterministic `evaluatedBy` values are separate from any future AI output |
| I16 Adaptive follow-ups | Authored follow-ups with deterministic conditions; the orchestrator accepts interviewer lines from any `InterviewerDialogue` |
| I17 Job-description interviews | Taxonomy tags plus the deterministic planner: an analysis step only needs to produce tags and seniority |
| I18 ElevenLabs | `SpeechOutput` interface with chunked, cancellable speech |
| I19 Real-time conversation | Turn boundaries are orchestrator events; a streaming provider sits behind the same events |
