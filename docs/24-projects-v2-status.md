# 24 — Projects V2 Recovery Audit and Status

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
| P12–P15 | Ten applications + virtual backend | Not started | See below |
| P16 | Thin projects → Learn | Not started | See below |
| P17–P19 | Audit, acceptance, activation, cleanup | Not started | See below |

## Verification log

- Workspace acceptance (`apps/web/e2e/project-workspace.spec.ts`) runs in Chromium **and Firefox**: preview renders the
  learner's multi-file app, learner code reading `parent.document` gets `SecurityError`, console relay, Check fails on
  starter and passes with the worked solution, inline file ops, reserved `/__checks__/` rejected, reload persistence,
  reset + restore, module syntax diagnostics with file:line.
- Live stack (local MySQL): anonymous draft migrated to a new account on sign-in, synced draft version 1, milestone 1
  completed authoritatively (QuickJS), progress recorded, Next advanced, and a source-only forged attempt for a project
  milestone rejected with 400.
