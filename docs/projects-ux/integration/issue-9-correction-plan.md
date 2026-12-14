# Issue #9 — proposed correction (awaiting review)

## Decision

**Sequence QuickJS probes in their existing authored order, awaiting each promise before invoking the next probe, within the same per-submission isolate.** Preserve the existing source-once execution model, shared lexical scope and total resource budget. Do not create a new virtual server API or a fresh QuickJS runtime for every probe.

This is a plan only. No shared execution, evaluation, project-runtime, curriculum, Interview or AI implementation has been changed.

## Evidence and cause

At committed main `c08106a`, real authenticated HTTP submissions of all 45 application milestones yielded 43 completions. With the complete submitted final solution trees:

| Final milestone | Combined check set | Same checks individually in fresh authoritative calls |
| --- | --- | --- |
| Auth `js-project-auth-client-005` | 6/8 | 8/8 |
| CRUD `js-project-crud-client-005` | 4/7 | 7/7 |

Both combined-set failures reproduce at the earlier UX head `3fe5bc0`, whose redesign does not change the execution or curriculum paths. Browser preview actions work. Individual checks are diagnostic evidence, **not an acceptable replacement for complete-set regression tests**.

Relevant paths:

- `packages/language-javascript/src/sandboxWrap.ts`: browser `buildProgram` uses awaited probe statements. `buildSyncProgram` registers `.then` callbacks but continues invoking all following probes immediately.
- `packages/language-javascript/src/domRunner.ts`: the browser DOM host uses an ordered `for` loop and awaits promise-valued expressions.
- `apps/server/src/services/AuthoritativeEvaluationService.ts`: evaluates the sync wrapper, then calls `runtime.executePendingJobs(-1)` and dumps its returned result object.
- `packages/evaluators/src/probes.ts`: produces a stable, deduplicated expression order from the authored checks. Keep this unchanged.
- `packages/project-runtime/src/virtualServer.ts`: `connect` replaces the module-level `connected` app and options. `virtualFetch` captures that app at each individual fetch invocation.
- `content/javascript/projects/trees/{auth-app,crud-app}/checks/app.js`: each async scenario creates/connects a fresh server and rebuilds the document before mounting the learner UI.

QuickJS currently starts scenario A, pauses at its promise, then starts B and replaces the shared connection before A resumes. A's first request may use A's server, while a later request uses B's. This explains registration succeeding but subsequent login seeing a different account store, and sign-out checking a different session store. The shared DOM and active log sink have analogous overlap risks; fixing only the server pointer would leave the general host-parity defect.

The browser waits for A to settle before invoking B. Shared module state is intentional within an attempt; overlapping scenarios are not the browser's execution semantics.

## Options considered

| Option | Decision and reason |
| --- | --- |
| Ordered awaited probes in the existing QuickJS isolate | **Recommended.** Matches browser order, evaluates source once, lets each scenario keep its connection/DOM/log sink until settled, and keeps authored cross-probe state behavior. |
| Fresh QuickJS isolate per probe | Reject for this fix. Re-executes learner initialization, alters intentional state between checks and output semantics, and risks multiplying resource allowances. |
| Separate virtual server instance bound to each probe/fetch client | Defer. Requires context propagation or API changes; does not isolate DOM, module state or log sinks. A single application preview intentionally retains one connection. |
| Change harnesses, expected results, sleeps or timeouts | Reject. Hides an execution-order defect and changes educational/evaluation contracts. |

## Narrow implementation boundary after review

1. Add failing regression tests first; reproduce both complete final-milestone sets without editing their checks or solution files.
2. Adapt **only the QuickJS wrapper's probe scheduling** in `sandboxWrap.ts`. Keep source execution and learner-log snapshotting synchronous and once per attempt. Start an internal ordered async probe driver, reusing the existing awaited capture policy where feasible. Return the same mutable result object immediately; the existing host can drain pending jobs and then inspect the completed object. Purely synchronous probes should still finish synchronously, preserving the current `buildSyncProgram` callers.
3. Keep each probe's log sink active until its awaited work settles; capture the snapshot and restore/discard the sink in `finally` before advancing. Handle rejection as a failed probe and continue in authored order, as the browser does. Promise/thenable assimilation must be exactly once, including throwing getters and double-resolution attempts.
4. Explicitly represent pending/unexecuted probes so an unresolved promise cannot be mistaken for success or silently omit checks. Confirm the host detects an unfinished driver after its bounded job drain. If current result fields cannot express this safely, add a private execution-completion marker and the smallest corresponding host check in `AuthoritativeEvaluationService.ts`; no API/SDK or Judgment contract change. Decide that detail with the regression tests, not by introducing a second runtime abstraction.
5. The existing QuickJS interrupt deadline, stack/memory/output limits and disposal remain in force for the **entire attempt**. Do not reset a deadline per probe, increase timeouts, spin while no jobs exist, or expose host callbacks/timers to settle promises.

Expected production diff: `sandboxWrap.ts`, and only if required for unresolved-driver detection, `AuthoritativeEvaluationService.ts`. Test changes belong to the existing wrap/authority suites. No `virtualServer.ts`, application harness, expected-value, curriculum, shared UI, Interview or AI changes are planned. The shared wrapper affects other modes, so this boundary requires review before implementation.

## Regression acceptance

### Complete submitted-file tests

Run the included read-only reproduction from the repository root:

```sh
AI_ENABLED=false OPENAI_API_KEY= pnpm exec tsx docs/projects-ux/integration/reproduce-authority.ts
```

On `c08106a` it prints Auth 6/8 and CRUD 4/7, then exits 1. It evaluates both complete check sets with actual QuickJS, requires no database writes or browser stubs, and deliberately expects unchanged solutions to pass. After the reviewed fix it must exit 0 with Auth 8/8 and CRUD 7/7.

Use `getProject`, `cumulativeSolutionFiles(project, finalIndex)` and `resolveEvaluationInput` to build the exact graph accepted by `/attempts`. Pass the original challenge containing **all** checks to the real QuickJS service in one call. Assert Auth 8/8, CRUD 7/7, `complete:true`, and no runtime error. Supply a deliberately unusable standalone `source` to establish that the submitted graph is authoritative.

Add real HTTP acceptance on an isolated local server/account: submit each final graph, verify authoritative counts, persisted completion, and idempotent reward behavior. Broken login/PATCH/delete solution variants must still fail; no changes to check expectations. Keep the failing baseline diagnostics in [issue #9](https://github.com/nick227/codeschooler/issues/9).

### Scheduling and host parity

- A minimal two-async-probe fixture replaces shared state before/after awaits and emits uniquely identifiable logs. Compare Worker/browser wrapper and **actual QuickJS**, not just `new Function(buildSyncProgram(...))`. Assert invocation/settlement order, values, snapshots and per-probe logs.
- Cover synchronous-only probes, mixed sync/async probes, nested promises, rejected promises, thrown expressions, throwing then getters and hostile thenables. A failed probe must not reorder or suppress subsequent otherwise-runnable probes.
- Cover an unresolved promise with no runnable jobs and an infinite microtask chain. Both must terminate safely without completion/XP, retaining existing resource caps. Distinguish “not reached” from a passing or incorrect-value result where current execution policy requires it.
- Verify learner source runs once; initial learner logs remain separate; intentional authored state changes between probes remain observable; snapshot/error truncation and nonce binding isolation are unchanged.
- Exercise the full Auth/CRUD final Submit in Chrome and Firefox and compare check outcomes to QuickJS. Preview interaction tests alone do not establish evaluation parity.

### Prevention across all applications

Add a parameterized real submitted-file authority matrix for all ten applications and all 45 milestones using each milestone's own cumulative solution tree. Keep the existing later-tree/earlier-milestone cumulative tests, and add the final-tree/full-milestone checks missing from that matrix. Do not merely change the fixture loop's upper bound without establishing that it tests the same file graph used by real submission.

Repeat complete submitted-file evaluations in fresh attempts to detect leaked state. Test multiple independent submissions concurrently: each submission already owns its own QuickJS runtime and must remain isolated. Do **not** randomize authored check order as a product behavior; stable authored order is part of parity. A separate deliberately self-resetting diagnostic fixture may permute probes to test that no overlap occurs.

Run sandbox escape/network/storage/timer denial tests, filesystem/linker protections, QuickJS interrupt/memory limits, malicious-probe/log tests and the full content/authority suites. Then `pnpm check`, all ten browser applications, authenticated drafts and authority, and remote CI on the final coordinated main candidate. Paid AI stays disabled; no curriculum or API changes.

## Review gate and completion criterion

Review the shared-wrapper boundary and unresolved-promise policy before implementation. The correction is accepted only when the complete Auth and CRUD check sets pass unchanged in both browser and authoritative hosts, all 45 real submitted-file milestones pass, rejected solutions still fail, and sandbox/cumulative regressions remain green. Current green CI alone is insufficient.
