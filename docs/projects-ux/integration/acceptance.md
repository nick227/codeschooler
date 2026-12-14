# Integrated Projects UX acceptance — 2026-12-13

**Current status:** the original blocker below is resolved. See the [December 14 stabilization verification](#stabilization-verification--december-14-2026) for final results and remaining limitations.

## Commit and isolation

- UX01–UX07 pushed intact to `origin/projects/ux-redesign`, ending at `3fe5bc0`.
- Fetch revealed that main already contained the entire branch via merge `1cac21f868dd9729605bc8a366c621f42fa96f8c`. No duplicate PR/merge was created.
- Validation worktree: `/home/administrator/web/codeschooler-projects-integration`, branch `projects/ux-integration`, based on committed `origin/main` `c08106a0a521cb3c86bf3fb05a374b650e7e3ffc`.
- User confirmed independent validation requires no further Claude coordination. Claude's worktree, files, configuration and processes were left untouched. Test web ports 5181/5182 and server port 3012 are independent. Disposable accounts use the `projects-integration-` prefix and `example.test` domain.
- Paid AI disabled explicitly with `AI_ENABLED=false` and empty `OPENAI_API_KEY` in the independent server. No paid AI acceptance was attempted. Database verification found zero AI requests for all five disposable acceptance accounts; those accounts and their test records were removed after acceptance.
- Current main has subsequent shared test-feedback changes in ProjectsResults, the Projects controller, output labels and scoped CSS. These were reviewed and tested as committed; none was overwritten with the older UX version.

## Results

Remote CI for the tested main commit is **success**: [run 49153692235](https://github.com/nick227/codeschooler/actions/runs/49153692235). The merge commit itself has no separate recorded workflow run; the later tested main includes it.

Local full `pnpm check`: **PASS**, exit 0; **107 browser tests passed (5.8 minutes)**. All content gates, SDK drift, typecheck, lint, unit tests and build completed. Unit results include 525 server tests (15 existing skips), 51 web, 733 evaluator, 31 language runtime, 18 project runtime and 12 interview-engine tests.

Two initial invocations stopped at existing five-second résumé/AI test timeouts under concurrent machine load. Worker concurrency was then limited with environment variables (`VITEST_MAX_FORKS=2`, `VITEST_MIN_FORKS=1`, equivalent thread limits), without source changes or increased timeouts. One invocation was terminated by SIGTERM during browser tests; the final supervised run completed successfully. The final run explicitly disabled AI through its environment.

**Real HTTP, real local backend and database, no API stubs:**

- Registration and cookie authentication.
- Browser editing produces an authenticated project draft PUT.
- A fresh browser context with only session cookies restores the account draft without local storage.
- Tip Calculator UI Submit is accepted by server authority: 4/4 checks, recorded completion and XP.
- File drawer visibility, guide tabs and responsive Code/Preview switches produce **zero additional backend requests**, measured after the existing draft debounce settles and for four seconds after interactions.
- Direct authenticated HTTP submission of all 45 milestones using the authored final multi-file solutions: **43 passed, 2 failed**. The request intentionally supplies an unusable standalone source string, confirming the server evaluates submitted project files.
- Knowledge's two-question concept check returns two real HTTP 201 authoritative correct answers.
- Learn editor Run/Submit works; Interview planning/start and initial activity render through real HTTP. No paid AI or speech provider is used.

**Acceptance blocker — not caused by a merge conflict:**

[Issue #9](https://github.com/nick227/codeschooler/issues/9): Auth App final milestone `js-project-auth-client-005` passes 6/8; CRUD final milestone `js-project-crud-client-005` passes 4/7. The same failures reproduce using `resolveEvaluationInput` and `AuthoritativeEvaluationService` on pre-integration UX head `3fe5bc0`. That branch changes no runtime, evaluator or curriculum files.

Auth fails registration-followed-by-login and session invalidation on sign-out. CRUD fails add, PATCH edit, and confirmed deletion. Existing cumulative fixtures check earlier milestones against later solution trees, but omit the final tree's own milestone. Green reference-source tests therefore do not establish final submitted-file acceptance. Additional diagnosis: all 8 Auth and all 7 CRUD checks pass individually in fresh authoritative calls with the same linked solutions. Their harnesses reconnect a module-level virtual server at each async probe start, strongly indicating cross-probe interference. Proposed next work: isolate or sequence asynchronous probes so each retains its own backend, and add submitted-file coverage for every final milestone, preserving educational contracts. This requires separate coordinated runtime/evaluation ownership; no such code was changed here.

## Visual and cross-feature acceptance

[Before/after gallery](../review.html); [integrated-main gallery](gallery.html).

Reviewed actual Chrome and Firefox workspace screenshots for Projects, Learn, Knowledge and Interview at 1440, 720 and 390 CSS pixels, plus Chrome authenticated catalog screenshots at all three widths. An additional 60 screenshots cover all ten Projects applications at 1440, 1024 and 390 pixels in both browsers (96 integrated-main images total). Editor and primary Projects actions remain usable; shared header overflow persists outside the redesign's scope. The standard combined-tree browser suite exercises all ten solved Projects apps, state preservation, keyboard/responsive behavior, Learn editing, Knowledge checking, Interview live coding/review and newer résumé/assessment flows.

## Limits and follow-ups

- [#7: shared navigation overflow](https://github.com/nick227/codeschooler/issues/7). Existing shared header clips/overflows on narrow workspaces; no shared layout modifications made.
- [#8: native browser zoom](https://github.com/nick227/codeschooler/issues/8). CSS viewport equivalents were tested; actual browser zoom UI, screen-reader narration and physical touch were not.
- Real backend means an independent local HTTP server backed by local MySQL, **not deployed production/staging**. Production sign-in/cookie/domain behavior and deployed account persistence remain untested.
- Full Interview completion/live coding in the automated suite uses API fixtures, with real application services behind fixtures. Live smoke confirms planning/start only; paid AI, hosted speech and live provider behavior remain untested.
- The full suite's browser API stubs do not replace the separate real-HTTP account and authority checks above.
- Existing build bundle-size warnings remain. Escape from the opaque preview iframe cannot reach the shell; visible restore controls remain available.
- Overall integration acceptance is **not fully passed** because of issue #9, despite green remote CI. No additional merge is warranted or performed; the redesign was already on main when this task began.

## Final fetch boundary

After the completed run and evidence commit, `origin/main` advanced to `736e40737219fac55ce0e6b061d356f38f410c74`. Six later commits add AI/admin authorization, audit/schema/API work and role-aware shared navigation. This report's full-check/CI/screenshot results are pinned to **c08106a**, not the later tree. Read-only diff inspection found no changes in Projects components/curriculum, project runtime, language runtime, authoritative evaluator or ProgressService between those refs; issue #9 remains applicable. The newer shared navigation/auth/AI changes have **not** received this integration run. No newer commits were merged into this evidence branch, and Claude's worktree remained protected.

## Proposed blocker correction

The [focused issue #9 correction plan](issue-9-correction-plan.md) recommends sequential, awaited QuickJS probes in the existing per-submission isolate to match browser behavior. It specifies complete-set reproductions, pending-promise handling, host parity, sandbox preservation and all-application prevention. Shared infrastructure remains unchanged pending review.

## Final Verification Addendum — 2026-12-14

- **Issue #9 resolved (PR #10 merged at `e77b702`):** QuickJS probes now await in authored order (`apps/server/src/services/AuthoritativeEvaluationService.ts`, `packages/language-javascript/src/sandboxWrap.ts`) and DOM sandbox execution includes `allow-forms` (with CSP `form-action 'none'`) plus off-screen rendered iframe handling in Gecko (`packages/language-javascript/src/domRunner.ts`). All **45/45** submitted-file application milestones pass in `apps/server/src/services/projectProbeOrdering.test.ts` (including Auth 8/8 and CRUD 7/7), and `apps/web/e2e/project-probe-parity.spec.ts` passes in both Chromium and Firefox. Remote `main` CI [run 49205982172](https://github.com/nick227/codeschooler/actions/runs/49205982172) passed (`10m22s`).
- **Issue #7 resolved:** Shared header navigation and authentication controls (`Brand`, `Learn`, `Projects`, `Interview`, `Knowledge`, `Profile`, `Save progress` / `Sign out`) wrap cleanly without horizontal overflow at `1440px`, `720px`, `390px`, and `320px` while preserving keyboard Tab navigation and the Projects outer-width preference (`apps/web/e2e/nav-and-zoom.spec.ts`).
- **Issue #8 resolved:** Real Chromium (`151.0.7922.34`) and Firefox (`153.0`) device-scaled `100%` and `200%` equivalent acceptance verified (actual native page zoom is recorded in the later addendum) across Projects, Learn, Knowledge, and Interview, including `AuthDialog` portal fix and short-viewport zoom compaction. See [zoom-acceptance.md](zoom-acceptance.md).


## Stabilization verification — December 14, 2026

This addendum supersedes the historical blocker and zoom limitations above. Verification uses `projects/stabilization-verification` in a separate worktree based on committed main **ce2aa2e**, which contains PRs [#10](https://github.com/nick227/codeschooler/pull/10) (merge **e77b702**) and [#14](https://github.com/nick227/codeschooler/pull/14) (merge **5e821ee**). Both merge CI runs passed: [#10 CI](https://github.com/nick227/codeschooler/actions/runs/49205982172), [#14 CI](https://github.com/nick227/codeschooler/actions/runs/49209829550). Subsequent committed main also passed [CI 49221173649](https://github.com/nick227/codeschooler/actions/runs/49221173649).

- The focused authority/security suite passes **61 tests**, including all **45** submitted-file milestones, complete Auth and CRUD sets, concurrent submissions, pending/rejected promises, limits, source-once behavior, snapshots, console capture and incorrect solutions. Checks, expected results and execution budgets remain unchanged.
- Earlier isolated real-HTTP acceptance after the sequential-probe correction passed **45/45 authenticated submissions**, authenticated draft save/restore into a fresh browser context, and Tip Calculator UI submission. Visual-only workspace interactions produced **zero additional backend requests** after draft debounce settled. This means a real local server/database, not deployed production. Final Auth/CRUD browser parity after the DOM iframe correction uses API fixtures plus real QuickJS, not a new deployed authenticated UI run.
- Native page zoom was previously mislabeled: PR #14 used device scaling. The corrected harness now tests headed Chrome **159.0.8154.58** and Firefox **153.0** with actual keyboard zoom and physical pointer input on an isolated X11 display. All four feature areas pass at 100% and 200%; actual screenshots were reviewed. See the [native zoom report and gallery](zoom-acceptance.md#actual-native-page-zoom--committed-main-ce2aa2e).
- One preliminary Firefox CRUD parity attempt failed in the QuickJS subprocess before browser evaluation. Five direct repeats passed. The initial failed attempt is retained here; no timeout or expectation was changed to hide it. The final full suite passed both Auth/CRUD parity cases in both browsers.
- No production code is changed by this verification update. Claude's active checkout, uncommitted mastery changes, environment and services remain untouched. Tests use independent ports, fixtures and processes with paid AI disabled.

Evidence: [before/after UX gallery](../review.html), [all-ten-app integrated gallery](gallery.html), [native zoom screenshots and measurements](zoom-acceptance.md).

Remaining limitations: deployed authentication/cookies/account persistence, hosted AI and speech providers, physical touch, screen readers, other operating systems and zoom above 200% were not tested. Existing bundle-size advisories remain outside scope. The opaque preview iframe cannot forward Escape to the shell; visible restore controls remain available.


Final local **`pnpm check`: PASS (exit 0)** on `ce2aa2e` plus this verification-only update: all curriculum gates, SDK drift, typecheck, lint, unit tests, builds and **130 browser tests (5.3 minutes)**. Unit results include 610 server passes (15 existing skips), 97 web, 733 evaluator, 59 JavaScript runtime, 18 project runtime and 76 learning-engine tests. All ten application previews, browser/QuickJS parity, navigation, keyboard access and state-preserving visual controls pass. An initial full-check invocation lacked `DATABASE_URL`; the completed rerun used a fresh disposable database on the isolated test instance. No execution/test timeouts or expectations were increased.
