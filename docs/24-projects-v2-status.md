# 24 — Projects V2 Recovery Audit, Status and Release Report

**Date:** 2026-12-12 (handoff from Cursor)
**Supersedes for status purposes:** the MR table in `23-projects-v2-spec.md`.

## Recovery audit (state found at `7e67547 refactor interrupted`)

| Area | Found | Verdict |
|------|-------|---------|
| Remote CI | Last two runs red: P8 (`b79d12e`) missing `@codemirror/lang-*` deps; `7e67547` typecheck error in `ProjectsCatalogPage` | Fixed in P7 (`c3c2e91`) |
| SDK | Spec gained project contract fields; generated types stale | Regenerated in P7 |
| Lint | ESLint linted authored content trees (`content/**/trees/*.js`) | Content excluded in P7 |
| E2E | Old Projects geometry test targeted the replaced `ModeCatalogPage` | Replaced with a Projects catalog card test in P7 |
| Feature flag | Flipped to default-on while the workspace still hard-coded Tip Calculator milestones; `modeItemWorkspacePath` routed every `js-project-*` id to the Tip workspace | Bug — fixed by the generic workspace (P8/P11) |
| Prisma | `ProjectDraft` model added; no API, no handlers, no version column for stale-write protection | Completed in P10 |
| Content | `application` block + `trees/tip-calculator` starter; starter duplicated in `tipCalculatorStarter.ts` | Unified in P11 (tree is the single source) |
| Judgment | Tip-specific entry resolution in `resolveProjectEvaluationSource` | Generalised in P11 |

## Roadmap status

| MR | Objective | Status at handoff | Resolution |
|----|-----------|-------------------|------------|
| P0–P6 | Pilot (VFS, linker, drafts, workspace, parity, Submit) | Done, Tip-only | Kept; generalised |
| P7 | Pilot push, CI, browser acceptance | CI red | Done (`c3c2e91`) |
| P8 | Workspace UX, file management | Partial (prompt/alert dialogs, flat list, Tip-only) | Done: generic workspace, folder tree, inline create/rename/delete, per-file undo, module/JSON diagnostics, console, resizable persisted panes, reset + restore, mobile switcher |
| P9 | Application catalog | Skeleton (raw fetch, mixed legacy) | Done: SDK hook, per-milestone progress, Start/Continue/Review, deep link to next milestone |
| P10 | Authenticated persistence | Model only | Done: `/project-drafts` with version-checked writes (409), debounced sync engine, anonymous→account migration, recovery slot |
| P11 | Multi-file authoring + validation | Schema stub | Done: starter/solutions/checks trees, cumulative fixtures, `virtual:project`/`virtual:server`, validator |
| P12 | Click Counter, Form Builder (+ Tip Calculator from P11) | Not started | Done (`facdcd3`) |
| P13 | Search Interface, Task Board, Shopping Cart, Expense Tracker | Not started | Done (`39ec2c4`) |
| P14 | Virtual backend runtime + API Dashboard + solved-app browser acceptance | Not started | Done (`3f4f612`) |
| P15 | Authentication and CRUD applications | Not started | Done (`f7d9959`) |
| P16 | Thin projects → Learn | Not started | Done (`3ed84c2`) — see `21-learn-consolidation-manifest.md` |
| P17 | Instructional and fixture audit | Not started | Done (`d8665e1`) |
| P18 | Browser, security and regression acceptance | Not started | Done (`0eee051`) |
| P19 | Default activation and legacy cleanup | Not started | Done (P19 commit) |

## Verification log

- Workspace acceptance (`apps/web/e2e/project-workspace.spec.ts`) runs in Chromium **and Firefox**: preview renders the
  learner's multi-file app, learner code reading `parent.document` gets `SecurityError`, console relay, Check fails on
  starter and passes with the worked solution, inline file ops, reserved `/__checks__/` rejected, reload persistence,
  reset + restore, module syntax diagnostics with file:line.
- Live stack (local MySQL): anonymous draft migrated to a new account on sign-in, synced draft version 1, milestone 1
  completed authoritatively (QuickJS), progress recorded, Next advanced, and a source-only forged attempt for a project
  milestone rejected with 400.

---

# Release report — Projects V2 complete

## Implemented capabilities

- **Workspace:** a multi-file editor with a folder tree; create, rename and
  delete for files and folders; tabs; HTML, CSS, JS and JSON editing;
  relative ES module imports; a live opaque-origin preview; console relay
  (including `[server]` lines); module and JSON diagnostics with file and
  line; resizable panes that remember their size; a mobile pane switcher;
  per-file reset; whole-project reset with restore; a milestone guide with a
  requirements checklist, a hint ladder and a worked solution; and consistent
  Run / Check / Next. Files persist across milestones.
- **Persistence:** versioned JSON snapshots with local autosave and reload
  recovery. Debounced server sync goes through `/project-drafts`, where
  version-checked writes reject stale ones with 409. Anonymous work migrates
  to the account on sign-in, and a recovery slot keeps the previous copy.
  Nothing is sent per keystroke or per Run. Learn drafts and historical
  progress are untouched.
- **Catalog:** application cards show what you build, technologies,
  difficulty, milestones, a client + simulated server badge and progress,
  with Start, Continue (deep-linked to the next milestone) or Review.
- **Simulated full stack:** `virtual:server` is an in-browser, Express-shaped
  HTTP simulation (routing, params, query, JSON, middleware, status codes,
  simulated latency, in-memory data). The client's `fetch` is routed to it,
  and the linker enforces client/server/shared boundaries. It is labelled
  everywhere as a browser simulation, not Node.js.
- **Authoring:** YAML plus `trees/<tree>/{starter, solutions/<milestone>, checks}`.
  Cumulative overlays generate the reference, previous-milestone and
  worked-solution fixtures. Validator and gate rules cover structure,
  linking, focus paths, the hint ladder, solution notes, mistake fixtures,
  three or more milestones and three or more linked modules.
  `pnpm content:new projects` scaffolds a valid three-milestone app.
  `scripts/project-debug.ts` explains fixture results.
- **Authority:** Submit sends `projectFiles`. The server validates paths,
  sizes and reserved paths, re-links, and evaluates in a capped QuickJS
  isolate with the minimal DOM and the virtual server. Client results are
  never trusted.

## Project inventory (10 multi-file applications)

| Project | Id | Milestones | Checks | Files | Notable |
|---|---|---|---|---|---|
| Click Counter | `js-project-click-counter` | 4 | 18 | 5 | state/view split, step control |
| Tip Calculator | `js-project-tip-calculator` | 5 | 24 | 6 | pure calc module, receipt, split |
| Form Builder | `js-project-form-builder` | 4 | 21 | 7 | JSON schema-driven form, rules module |
| Search Interface | `js-project-filtered-list` | 4 | 17 | 7 | search + filters over JSON data |
| Task Board | `js-project-task-board` | 5 | 23 | 8 | columns, add/move, localStorage persistence |
| Shopping Cart | `js-project-shopping-cart` | 4 | 19 | 10 | catalog, cart state, promo codes |
| Expense Tracker | `js-project-expense-tracker` | 4 | 23 | 9 | categories, totals, persistence |
| API Dashboard | `js-project-http-toolkit` | 5 | 36 | 11 | client + simulated server, incidents |
| Authentication App | `js-project-auth-app` | 5 | 21 | 10 | register/login, sessions, protected routes (fictional, simulated) |
| CRUD Application | `js-project-crud-app` | 5 | 21 | 8 | REST CRUD, search, PATCH, two-step delete |

Every milestone is cumulative: a solution through milestone N passes every
milestone up to N, and the previous milestone's tree must fail milestone N.

## Architectural changes

- `@code-trainer/project-runtime`: JSON modules, `virtual:server`,
  `virtual:project` (harness-only), client/server import boundaries, clear
  errors for re-exports.
- `packages/learning-engine`: application loader and validator,
  `legacyLocations` (aliases and retired-project homes), and P17 audit rules.
- API: project drafts (`/project-drafts`), catalog fields
  (`milestoneChallengeIds`, `virtualApi`, …) and
  `GET /legacy/locations/{legacyId}`. The SDK is regenerated.
- Prisma: `ProjectDraft` (additive). No destructive migrations. Retired
  challenge rows stay in place and are projected onto their aliases when read.
- Web: generic `ProjectWorkspacePage`, `ProjectsCatalogPage` and a single
  `LegacyRedirectPage`. Removed: the Projects V2 flag, the single-file project
  route (`ModeChallengePage`) and Tip-specific pilot code.
- No new infrastructure, services, paid APIs, network imports, WebContainers
  or remote execution.

## Test results (final run)

- `pnpm check` passes: content lint and gate (structural, pedagogical,
  coverage, behavioral), authoring acceptance, SDK drift, typecheck, lint,
  unit tests, build and e2e.
  - evaluators: 715 tests (browser Judgment for every Learn challenge and
    every project fixture)
  - server: 435 passed, with QuickJS authority for every fixture,
    project-file authority, backend isolation, and DB-backed legacy progress
    continuity and draft service (MySQL via `.env` locally, a service container in CI)
  - learning-engine: 31; project-runtime: 18; language-javascript: 29; web: 38
- Playwright: 45 tests.
  - `project-workspace`, `project-apps` (all ten solved apps driven like a
    learner) and `project-security` (sandbox escape probes) run in
    **Chromium and Firefox**.
  - Learn, Knowledge, catalogs and legacy redirects run in Chromium.
- Remote CI: green for every pushed MR (see `gh run list`).

## Limitations

- Judgment uses QuickJS's minimal DOM: no layout, CSSOM, focus or timers, and
  quoted attribute selectors containing spaces are unsupported. Visual and
  interactive behavior is proven in real browsers by `project-apps.spec.ts`
  instead (see `23-projects-v2-spec.md`).
- `virtual:server` is not Node. There is no filesystem, sockets, streams,
  real crypto or persistence across preview reloads. The Authentication app's
  hash is a labelled teaching stand-in.
- No npm packages or network imports, and no `export … from` re-exports.
- Drafts of the five aliased legacy challenges stay stored but are not
  offered for their Learn counterparts, whose starter code differs.

## Readiness for Interview V2

Interview V2 can reuse the following without changes:
- Execution → Judgment → Submission
- the learner-safe challenge projection
- the Learn LeetCode module (which already holds the former Interview coding
  catalog)
- the legacy redirect service
- the authoritative evaluation path

The interim Interview landing page and the `/interview/:id` redirects are
stable. No Projects work blocks it.

## Close-out (P20)

- **Catalog:** restored the shared two-column catalog (`CatalogLayout`):
  categories on the left; compact project rows on the right with the build
  summary, difficulty, milestone progress, simulated-server badge and
  distinctive technologies; Start / Continue (deep link to the next
  milestone) / Review; project progress full width below. The card
  components and `projects-catalog.css` are removed. `CatalogItemRow` gains
  optional `description` and `statusLabel` props (Learn rows unchanged).
- **Terminology:** the workspace uses Run / Submit / Next like Learn
  ("Submit again" re-verifies a passed milestone after further edits).
- **Usability fix:** hidden file-tree actions took width from file names.
  They now overlay the row on hover or keyboard focus, and stay inline on
  touch screens.
- **Decisions recorded:** retired-challenge aliases approved. Read-only
  recovery for the five aliased legacy drafts and persistent virtual databases
  are deferred. No further runtime expansion.
- **Preview fit (P21):** a new acceptance assertion found horizontal overflow in
  five apps' starter layouts at the default preview width: Shopping Cart,
  Expense Tracker, API Dashboard, Authentication and CRUD. The fix is
  CSS-only: form controls may shrink, and grids stack below 640px. All ten
  apps now fit in Chromium and Firefox. Checks and content revisions are
  unchanged, and existing drafts keep their own files.
