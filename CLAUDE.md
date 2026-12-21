# Project State — Code Trainer

## MVP

**What it does:** An editor-first coding education platform. Learners write and run real JavaScript in a reusable Code Workspace while an inline AI assistant diagnoses mistakes, gives graduated hints, and tracks skill mastery. Four pillars: Learn (guided lessons), Projects, Interview (LeetCode-style), Knowledge (quizzes).

**Users:** Single role (learner). No teacher/admin roles in V1.

**In V1 (validation and reuse slice per docs/15-16):**
- App Shell (Home, Learn, Projects, Interview, Knowledge, Progress)
- Learn content browser with guided Variables, independent transfer, a second concept, and concept checks
- Challenge Workspace: CodeMirror editor with live JS syntax highlighting + diagnostics, HUD (goal/progress/assistant), Runtime panel (output)
- Manifest-driven JavaScript execution: disposable Worker for language exercises and opaque-origin, CSP-restricted iframe for DOM exercises
- Inline assistant: deterministic, reviewed hint ladder and teaching-state policy (Level 0-4 per docs/10); optional AI conversation is a later layer
- Auth, anonymous-to-account merge, and newest-draft continuity
- Server-authoritative XP, progress, learning evidence, telemetry, and skill mastery
- Thin production-quality reuse slices for Projects, Interview, and Knowledge

**Parking lot (V2+):**
- Deeper catalogs for all four pillars
- Awards/achievements UI
- More languages (language-adapter boundary exists; JavaScript, and TypeScript compiled to JavaScript, are implemented)
- CMS-backed curriculum (content ships as versioned YAML in this repo for V1)

**Stack:** pnpm workspaces monorepo. `apps/web` — Vite + React + TypeScript + Tailwind + **CodeMirror 6** (not Monaco — lighter, better inline-decoration API for HUD-anchored diagnostics, better mobile/keyboard support, matches doc 09's "annotations anchored to code" requirement). `apps/server` — Fastify + TypeScript, OpenAPI-first via `fastify-openapi-glue`. `packages/db` — Prisma + MySQL, **user-state only** (see Architecture Deviations). SDK — `openapi-fetch` + React Query hooks, same pattern as factory default.

**Plugins:** none from the standard plugin catalog. The validation slice has no live AI dependency; its `AssistantService` advances reviewed, authored hints deterministically.

**Assumptions:**
- Deterministic parser, evaluator, misconception, and authored-hint systems own the teaching loop. An optional future AI boundary may rephrase or deepen explanations but never determines correctness.
- Curriculum content (Track/Section/Lesson/Challenge/Check/Skill) is declarative YAML in `/content`, not database rows — matches docs/03's explicit "content portability" requirement and enables a git-reviewable, non-engineer-editable-later authoring flow.
- Browser evaluation is immediate UX feedback only. Authenticated completion is re-evaluated in a fresh, capped QuickJS WASM isolate; clients never submit pass counts or XP amounts. Reward ledger writes and anonymous merges are idempotent.

## Content authoring (agents)

- YAML under `content/` is the only runtime curriculum source for this phase. Do not edit `content/drafts/` for product changes. Do not introduce a parallel content source.
- Entry doc: [`docs/AUTHORING.md`](docs/AUTHORING.md). Scaffold with `pnpm content:new`, then `pnpm content:validate:target --id …`, then `pnpm content:gate` before merge.
- `pnpm check` runs `content:gate` (structural + pedagogical + coverage baseline + fixture behavioral). Preserve catalog metadata such as `topic` in OpenAPI when changing public projections.

## Architecture Deviations from Factory Defaults

This is a learning-content platform, not a social CRUD app, so several defaults from `references/core-architecture.md` and `references/domain-defaults.md` don't apply as-is:

1. **Curriculum is not database rows.** `content/javascript/learn/*.yaml` holds Track/Section/Lesson/Challenge/Skill definitions, validated against `packages/content-schema` (Zod). `packages/learning-engine` loads and queries this content with pure functions — no DB access. The API still exposes curriculum-browsing routes (so the frontend never imports YAML directly, preserving the SDK-is-the-only-bridge rule) but those handlers read from `learning-engine`, not Prisma.
2. **Prisma owns only user-generated state**: identity/session, attempts, drafts, progress, evidence, telemetry, rewards, mastery, merge receipts, question attempts, the one-way follow graph (`UserFollow`), and interview sessions/responses (kept separate from curriculum progress: no XP, mastery or completion). No curriculum tables are introduced.
3. **Editor, runner, and evaluators are reusable software primitives.** The browser imports them directly for responsive feedback. Authenticated `Check` also sends source and evidence metadata to the server, where an independent QuickJS evaluator decides correctness and rewards without exposing Node, network, storage, filesystem, or application credentials.
4. **Assistant correctness is deterministic.** `POST /assistant/hint` exposes the next reviewed hint without sending the complete answer ladder to the browser. Future AI conversation, if added, remains downstream of authoritative parser/runtime/evaluator state.
5. **Assessment path is Execution → Judgment → Submission.** Hosts differ (Worker, DOM iframe, QuickJS); Judgment is shared in `packages/evaluators`; Submission is server Progress accounting. Client **Attempt lifecycle** orchestrates eligibility only. Vocabulary: [`GLOSSARY.md`](GLOSSARY.md); decisions: [`docs/adr/0001-execution-judgment-submission.md`](docs/adr/0001-execution-judgment-submission.md), [`docs/adr/0002-learner-safe-challenge-projection.md`](docs/adr/0002-learner-safe-challenge-projection.md). Regression: `pnpm test:architecture`.

## Phase Completed

Phase 2 — Learning validation and architecture stress slice: guided-to-transfer-to-concept evidence loop, privacy-minimal telemetry, authoritative rewards, identity continuity, hostile DOM isolation, and all four product modes using shared contracts.

Architecture consolidation (MR01–10) — shared Judgment, learner-safe Challenge projection, minimal-DOM factory, pedagogical findings, Attempt lifecycle extract, sandbox wrap policy, and architecture regression harness.

## Modules Built

- [x] Monorepo scaffold
- [x] content-schema + learning-engine + nine Learn challenges, transfer, and concept checks
- [x] language-javascript + evaluator registry and client-side runner
- [x] Prisma schema (user-state)
- [x] OpenAPI spec and generated SDK
- [x] Fastify server (auth, authoritative checks, content, drafts, merge, evidence, telemetry, progress, deterministic hints)
- [x] Web app shell and all four mode catalogs
- [x] Challenge Workspace (CodeMirror editor + HUD + runtime)
- [x] Variables vertical slice end to end
- [x] First Gauntlet QA pass with desktop/mobile/browser-runtime checks
- [x] Transfer challenge and short concept check using the same canonical skills
- [x] Anonymous-to-account evidence/draft/telemetry merge
- [x] Projects, Interview, and Knowledge reuse slices
- [x] Source-free learning telemetry and independent/hinted/failed transfer evidence
- [x] Opaque-origin DOM sandbox and server QuickJS authority
- [x] Shared Judgment (`packages/evaluators`) + learner-safe Challenge projection
- [x] Pedagogical findings (gate + batch), Attempt lifecycle, sandbox wrap, `test:architecture`
- [x] Projects V2: multi-file workspace, project drafts, application catalog, `virtual:server`, ten applications, thin projects retired into Learn, audit rules, browser/security acceptance (docs/24)
- [x] Interview V2 (I01–I13): interview content model and banks (`content/interview/`), seeded planner, `@code-trainer/interview-engine` orchestrator (Interviewer and Coach roles), sessions API, meeting room, mixed formats, live coding, browser speech, review and history, fifteen collections (docs/25, docs/26)
- [x] Classes foundations (docs/35 MR 1): `classes` Learn section (eleven challenges, `classes-v1` evidence sequence), five Knowledge modules in the `classes` topic, `classes-concept-check`
- [x] Evaluator `AbortController`/`EventTarget` compatibility in the QuickJS authority with browser/server parity tests (docs/35 MR 2)
- [x] Class design and lifecycle (docs/35 MR 3): `class-design` Learn section (ten challenges, `class-lifecycle-v1` evidence sequence), five Knowledge additions, `class-design-review`, `class-lifecycle-concept-check`, interview references
- [x] Delivery Tracker project (docs/35 MR 4, docs/37): four milestones built from injected, disposable classes; minimal DOM and `virtual:server` fetch honour `AbortSignal`; the QuickJS fixture suite covers timer challenges
- [x] TypeScript runtime (docs/39 MR T1): `packages/language-typescript` (pinned compiler, lazy browser Worker, Node compile before QuickJS), `language: typescript` challenges, the `typeCheck` check with never-run type tests, editor type errors, and a Node/QuickJS/browser parity corpus
- [x] TypeScript foundations (docs/39 MR T2): `typescript-foundations` Learn section (eleven challenges, `ts-foundations-v1` evidence sequence), `ts-foundations-concept-check`
- [x] TypeScript modelling (docs/39 MR T3): `typescript-modelling` Learn section (eleven challenges, `ts-modelling-v1` evidence sequence), `ts-modelling-concept-check`; TypeScript live coding in Interview (`banks/typescript-references.yaml`, live-coding section in the TypeScript blueprint)
- [x] TypeScript Projects (docs/39 MR T4): multi-file TypeScript in Projects (type checked across files, compiled line for line, linked; browser and server share `prepareProjectFiles`) and the Support Ticket Inbox application (`js-project-ticket-inbox`)
- [x] React runtime (docs/40 MR R1): `packages/language-react` (React 18.3.1 supplied by the runtime in the preview and in QuickJS, minimal-DOM additions, TSX with React types), the `renders` check, and a Node/QuickJS/browser parity set
- [x] React curriculum (docs/40 MR R2–R4): React Knowledge subject (`react.fundamentals`, three modules, `react-review`); `react-foundations` and `react-effects-and-data` Learn sections with concept checks; React live coding in Interview (`banks/react-references.yaml`)
- [x] Team Task Board (docs/40 MR R5): React application project (`js-project-react-task-board`) with cancellable loading, lifted filter state, optimistic moves with rollback and a cancellable detail panel
- [x] Community river: one 680px column with small (activity rollups, short notes) and large (titled posts, YouTube, solutions) cards; post composer modal with optional title, Markdown body, YouTube embed and curriculum link (`CommunityEntry.meta.media` leaves room for uploaded images); system `ACTIVITY` rollups keyed by `rollupKey` (`system:challenge_solved:<id>:<day>`, `system:project_completed:<id>:<day>`, `system:knowledge_published:<id>`) bump `activityAt` instead of adding rows; startup `syncCommunityActivity` baselines the Knowledge library silently
- [x] Community rails: three-column `/community`, edge to edge at the site header's insets (fixed 240px left and 280px right rails, the river fills between; right rail from 1080px, left from 1320px). Left rail is editorial picks from `content/community/featured.yaml` (challenge, project, Knowledge lesson or interview blueprint ids, optional `startsAt`/`endsAt`; `pnpm content:gate` fails on an id that does not resolve), served publicly by `GET /community/rails`. Right rail is `GET /community/me/rails`: profile and follow counts, up to three unfinished challenges or projects, and recent posts by followed public authors. Every section has a fallback: `startHere` (first unfinished challenge) when nothing is in progress, suggested members when following shows nothing, and the profile card comes from the session so the rail never waits or stays blank
- [x] Community strip and breaks: `GET /community/rails` also returns featured members (public accounts ranked by completions plus 3× posts over 30 days, quiet members fill to 16), one interview discussion question per UTC day, and the latest shared challenge solution that is not already a river card; `followedMembers` in the personal rail marks who the viewer follows. The river shows five members under the composer (only with three or more), then at most three breaks: interview prompt, a shelf of the remaining members (three or more), a split code card. The first break comes after three entries, then every five, and never ends the river
- [x] Community announcements: `content/community/announcements.yaml` (id, publishedAt, title, body, optional href and linkLabel; gate-checked) is synced on server start into `ACTIVITY` rows keyed `system:announcement:<id>` (edits update in place, removed ids are unpublished) and rendered as a white card with a dark left edge. The river sits on a grey Community canvas with white cards; the member grid has no horizontal scroll, and the rail's suggestions skip members already in it. `pnpm --filter server community:demo` seeds a varied local demo river (`--clean` removes it) and refuses Railway databases

- [x] Community performance: `docs/perf/community-baseline.md` holds the measured baseline and every before/after since; measure with `pnpm --filter web perf:community` (browser) and `pnpm --filter server perf:queries` (local queries per endpoint). The web server sends precompressed, immutable `/assets` and revalidated HTML; the river patches its cache instead of refetching, keeps shown cards in place, never polls (a `limit=1` check runs only on returning to the tab), rolls activity cards up with a 60-minute cooldown on moving to the top, and brings back an older liked post after a quiet day. Railway starts both services with `node` directly (start commands live in the Railway dashboard, recorded in the baseline doc), so both entry points handle SIGTERM
- [x] Profile wall posts and privacy: any signed-in member can write on another member's public profile (`CommunityEntry.targetUserId`, `targetUsername` on `POST /community/entries`); wall posts show on that profile's Posts list, never in the feed, and the author or the profile owner can delete them (`DELETE /community/entries/{entryId}`). A private profile hides only the profile page (visitors get 403 and a "keeps their profile private" screen; missing or suspended accounts stay 404): private members still post, share and comment under their name. Only suspension hides a member's content. Member discovery (featured members, suggestions) stays public-only

## Last Session Summary

Completed Interview V2 initial release (I01–I13, docs/26 release report): a text-complete virtual mock interview platform with browser-native speech. Interview content lives in `content/interview/` (taxonomy, conversation, banks that reference Knowledge and Learn by id, blueprints); `pnpm content:gate` dry-runs every blueprint. The pure orchestrator in `packages/interview-engine` keeps Interviewer dialogue and Coach analysis as separate replaceable providers. Anonymous interviews stay on the device and are checked in the browser; signed-in sessions are judged server-side (QuickJS for code) and never write curriculum progress. I14–I19 (hosted transcription, AI feedback, adaptive follow-ups, job-description interviews, ElevenLabs, real-time conversation) have boundaries but no implementation.
