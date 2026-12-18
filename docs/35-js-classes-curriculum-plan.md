# 35 — JavaScript classes curriculum plan

Status: **approved and delivered.** MR 1 (Section A), MR 2 (evaluator compatibility), MR 3 (Section B) and MR 4 (the Delivery Tracker project, specified in [docs/37](37-class-design-project-spec.md)) are complete.

Decisions (approved 2026-12-15):

- Runtime option A: add `AbortController` compatibility to the server
  evaluator, in its own MR, with explicit browser/server parity tests
  **before** any cancellation challenge ships.
- Two separate Learn sections. Foundations (`classes`) follow
  `errors-and-debugging`; advanced class design (`class-design`) follows
  `software-design`.
- A Projects application built from these patterns is a later MR.
- Each MR is delivered and merged independently.

## Goal

Teach classes the way working engineers use them. Learners should be able to
build a small stateful object that keeps its own rules, gets its collaborators
passed in, cleans up after itself and cancels work it no longer needs. They
should also be able to tell when a class is the wrong tool. Today the
curriculum covers classes in a single Knowledge module (`js-classes`, three
questions). No Learn challenge exercises `class` syntax as its main skill.

Topics in scope:

1. Class foundations and constructor discipline
2. Hard encapsulation with `#` private fields
3. Static members and factory methods
4. Composition over deep inheritance
5. Explicit dependency injection
6. Lifecycle guards and `AbortController` teardown
7. Side-effect-free getters and serialization boundaries
8. Observable state and reactive subscriptions
9. Async flows and request cancellation
10. Cohesive classes vs. plain functions

## Shape

The topics split into language mechanics, which can come early, and design
and lifecycle, which need async and composition first. Existing sections
have about 10 challenges each. The plan follows that and adds **two Learn
sections**, each with its own evidence sequence and Knowledge concept check.

| | Section A: `classes` | Section B: `class-design` |
|---|---|---|
| Title | Classes | Class Design and Lifecycle |
| Topics | 1, 2, 3, 7, 10 | 4, 5, 6, 8, 9 |
| Track position | after `errors-and-debugging` (constructors throw) | after `software-design`, before `software-composition` (needs `async-and-apis`) |
| Evidence sequence | `classes-v1` | `class-lifecycle-v1` |
| Concept check | `classes-concept-check` | `class-lifecycle-concept-check` |
| Knowledge home | new topic `classes` in subject `javascript.modern_es6` | existing architecture and async topics |

## Skills (`content/skills.yaml`)

Skills are never renamed or removed, so add only what existing skills cannot
express. Each skill is added in the MR that first uses it: MR 1 added
`javascript.classes` and `javascript.encapsulation`.

| New skill | Covers | Prerequisites |
|---|---|---|
| `javascript.classes` | class syntax, constructors, methods, statics, factories | `javascript.objects`, `javascript.functions` |
| `javascript.encapsulation` | `#` fields and methods, brand checks, read-only getters, serialization boundaries | `javascript.classes` |
| `javascript.dependency_injection` | constructor injection, required-dependency guards, fakes in tests | `javascript.classes`, `javascript.interfaces_contracts` |
| `javascript.resource_lifecycle` | start/dispose guards, idempotent teardown, `AbortController` as a teardown handle | `javascript.classes`, `javascript.dom_events` |
| `javascript.cancellation` | per-request controllers, latest-wins, ignoring `AbortError` | `javascript.async_await`, `javascript.promises` |

Reuse existing skills where they fit: `composition_over_inheritance`,
`state_management`, `event_driven`, `async_composition`, `test_seams`,
`readable_code`, `closures`, `error_handling`.

Evidence-sequence skill sets (must match exactly across the guided challenge,
the transfer challenge and the concept check, per `validate.ts`):

- `classes-v1`: `[javascript.classes, javascript.encapsulation]`
- `class-lifecycle-v1`: `[javascript.classes, javascript.resource_lifecycle, javascript.cancellation]`

## Runtime constraint (option A approved, MR 2)

Probed against the server QuickJS evaluator (2026-12-15):

| Feature | Browser Worker | QuickJS (authoritative) |
|---|---|---|
| `#private` fields and methods, `static {}` blocks, `#x in obj` | yes | **yes** |
| Awaited promise-valued probes (`functionReturns` on an `async` demo) | yes | yes (`executePendingJobs`) |
| `AbortController` / `AbortSignal` | yes | **no** |
| `EventTarget` | yes | **no** |
| `queueMicrotask` | yes | **no** |

So a challenge that calls `new AbortController()` passes in the browser and
fails the signed-in check, which is exactly the split
`authoritative-fixtures.test.ts` exists to catch. Two options were considered; **A was approved**:

- **A (approved): add `abortControllerPrelude()`** to
  `packages/language-javascript`, next to `structuredClonePrelude()`. It
  would be a small spec-faithful `AbortController`/`AbortSignal` (`aborted`,
  `reason`, `throwIfAborted`, `addEventListener('abort', fn, { once })`,
  `onabort`, `AbortSignal.abort()`) plus a minimal `EventTarget`. The server
  would inject it the same way it injects the structured-clone prelude, and
  parity tests would run the same programs in both hosts. This is a runtime
  change, which `AUTHORING.md` says needs explicit approval.
- **B (YAML only): pass signals in instead of constructing them.** Each demo
  function builds a fake signal and hands it to the learner's class. That fits
  the dependency-injection lesson, but learners never touch the real API, and
  `js-cls-106` and `js-cls-109` lose most of their value.

Section A does not depend on this decision and can ship first.

## Check strategy

The evaluator has eight check types, and only `functionReturns` can observe
behaviour. Each challenge therefore keeps a `demoX()` function, marked "keep as
written", that drives the class and returns a JSON-like snapshot. Snapshot
probes that turn class quality into data the checks can compare:

| Property to enforce | Probe inside the demo |
|---|---|
| Truly private state | `Object.keys(obj)`, `JSON.stringify(obj)`, `"balance" in obj`, the result of `obj.balance = 999` and a re-read |
| Constructor rejects bad input | `try { new X(bad) } catch (e) { return e.name }` |
| Getter has no side effects | read the getter twice and compare the values and a call counter |
| Serialization boundary | `JSON.parse(JSON.stringify(obj))` keys; `X.fromJSON(json) instanceof X`; a secret is absent |
| Idempotent teardown | `dispose(); dispose();` without throwing; use after dispose returns `e.name` |
| Unsubscribe works | a trace array of listener calls before and after unsubscribing |
| Latest-wins cancellation | an injected fake `fetch` with manually resolved deferreds (no timers) and a trace of applied results |
| DI and determinism | the demo injects a fixed clock and id generator, then compares exact output |

Known limitation, to note in each affected challenge's authoring notes: a
closure-based or `WeakMap`-based private implementation passes the same
behavioural probes as `#`. It meets the objective (state is truly
inaccessible), so it can be an `acceptedSolution`. The `_balance` convention
fails, because it shows up in `Object.keys`.

All challenges use the Worker runtime with
`capabilities: {network: false, storage: false, timers: false, dom: false}`.

## Section A: `classes` (delivered in MR 1)

| # | Id | Lesson | Title | Archetype | Guidance | What the checks enforce | Authored rejected fixtures |
|---|---|---|---|---|---|---|---|
| 1 | `js-cls-001` | Constructors and Invariants | Temperature Reading | implementation | guided | validate, then convert, then range-check; `TypeError` vs `RangeError`; frozen value object | no validation; valid but mutable |
| 2 | `js-cls-002` | Constructors and Invariants | Half-Built Accounts | debugging | supported | throw instead of early `return`; normalize at the boundary; validate before assigning | throws but never normalizes; early return kept for blank names |
| 3 | `js-cls-003` ★ | Private State | Bank Account | implementation | guided (`classes-v1` guided-practice) | `#balance`, setter-less getter, no-overdraft invariant, empty `Object.keys` and `"{}"` JSON | `_balance` convention; overdraft allowed |
| 4 | `js-cls-004` | Private State | Genuine Tickets | implementation | supported | `#code in value` brand check with a primitive guard; per-class privacy in `equals` | `instanceof`; duck typing on `code` |
| 5 | `js-cls-005` | Static Members and Factories | Money Factories | implementation | supported | strict integer constructor, `fromCents`/`parse` factories, `static ZERO`, immutable `plus` | float parse (`0.29` → 28 cents); `plus` mutates |
| 6 | `js-cls-006` | Static Members and Factories | Named Ranges | refactoring | supported | boolean-flag constructor replaced by `inclusive`/`halfOpen`; static comparator usable by `sort` | half-open includes the end; comparator as instance method |
| 7 | `js-cls-007` | Getters and Serialization | The Getter That Sorted | debugging | supported | getters copy before sorting, never `shift`, return copied entries | copies array but shares entries; still sorts in place |
| 8 | `js-cls-008` | Getters and Serialization | Session Round Trip | implementation | independent | explicit versioned `toJSON` without the token; `fromJSON` revives a real instance; injected `now` | public token leaks; `fromJSON` returns plain data |
| 9 | `js-cls-009` | Classes or Functions | Unclassing Utilities | refactoring | supported | static-only and throwaway classes become plain functions; both classes removed | wrappers keep the classes; truncate off by the ellipsis |
| 10 | `js-cls-010` | Classes or Functions | When State Earns a Class | implementation | supported | module-level state becomes independent `TokenBucket` instances; refill capped at capacity | class wraps shared module state; refill ignores capacity |
| 11 | `js-transfer-classes-011` ★ | Independent Practice | Inventory Ledger | implementation | independent (`classes-v1` transfer) | invariants at every entry point, private `Map`, pure getter, sorted versioned `toJSON`/`fromJSON` | public stock map; ship drives stock negative |

★ = evidence-sequence member. Every reference, accepted and rejected fixture
runs in browser Judgment (`curriculum-fixtures.test.ts`) and server QuickJS
(`authoritative-fixtures.test.ts`). Each rejected fixture was also checked
to fail on the check that targets its mistake, not by crashing.

## Section B: `class-design` (delivered in MR 3)

| # | Id | Lesson (topic) | Title | Archetype | Guidance | Core behaviour checked | Authored rejected fixture |
|---|---|---|---|---|---|---|---|
| 1 | `js-cls-101` | Composition over inheritance (4) | Flattening the Hierarchy | refactoring | guided | `AdminUser extends Moderator extends User` becomes `User` plus an injected `permissions` policy; `can(action)` results unchanged | the hierarchy is kept but the overrides break `can` |
| 2 | `js-cls-102` | Composition over inheritance (4) | Fragile Base Class | debugging | supported | `CountingSet extends Set` double-counts because `addAll` calls the overridden `add`; fix by wrapping a `#set` | the subclass is patched but still double-counts |
| 3 | `js-cls-103` | Dependency injection (5) | Order Service with Fakes | implementation | supported | `new OrderService({ repo, clock, ids })`; no `Date.now()` or `Math.random()` inside; exact deterministic output | reads `Date.now()` directly |
| 4 | `js-cls-104` | Dependency injection (5) | Missing Collaborator | implementation | supported | constructor throws a `TypeError` naming the missing dependency; optional `logger` defaults to a no-op | silently accepts `undefined` |
| 5 | `js-cls-105` | Lifecycle guards (6) | Start Once, Dispose Once | implementation | supported | states `idle → running → disposed`; repeated `start()` is a no-op; `dispose()` is idempotent; calls after dispose throw | second `dispose()` throws / restart allowed |
| 6 | `js-cls-106` | Lifecycle guards (6) | One Abort, Every Listener | implementation | supported | registers listeners on an injected target with `{ signal }`; `dispose()` calls `#controller.abort()` and all handlers stop firing | removes only one listener |
| 7 | `js-cls-107` | Observable state (8) | Subscribable Store | implementation | supported | `subscribe(fn)` returns `unsubscribe`; listeners get a frozen snapshot; `set` with an unchanged value does not notify | notify before the state update |
| 8 | `js-cls-108` | Observable state (8) | Unsubscribe Mid-Notify | debugging | supported | splicing the listener array during notify skips the next listener; iterate a copy or a `Set` | in-place splice kept |
| 9 | `js-cls-109` ★ | Request cancellation (9) | Latest Search Wins | implementation | guided (`class-lifecycle-v1` guided-practice) | each `search(q)` aborts the previous controller; `AbortError` is swallowed; only the newest result is applied; `dispose()` aborts in-flight work | applies stale results |
| 10 | `js-transfer-lifecycle-110` ★ | Transfer | Live Price Ticker | implementation | independent (`class-lifecycle-v1` transfer) | new scenario: injected `fetchQuote`, subscribers, `refresh()` cancels the previous request, `dispose()` aborts and drops subscribers | dispose leaves the request running |

`js-cls-106`, `js-cls-109` and `js-transfer-lifecycle-110` use the real
`new AbortController()`, so they wait for MR 2's evaluator compatibility and
parity tests.

## Knowledge

Module limits (`MODULE_LIMITS`): at most 3 paragraphs, 2 visuals, 1 callout,
one example of 16 lines or fewer, and about 1–4 questions per module. Several
existing modules are close neighbours, so the new ones stay class-specific and
link to them rather than repeating them.

### New topic `classes` in subject `javascript.modern_es6` (delivered in MR 1)

| Module id | Title | Reinforcement questions |
|---|---|---|
| `js-class-constructors` | Constructors that guarantee a valid object | `cls-ctor-return-001`, `cls-ctor-throw-003`, `cls-ctor-async-002` |
| `js-classes` *(existing, revision 2)* | Classes and private fields | `js-class-private-016`, `cls-private-keys-004`, `cls-private-brand-005`, `js-class-this-017` |
| `js-static-members` | Static members and factory methods | `cls-static-instance-006`, `cls-static-flags-007`, `cls-static-shared-008` |
| `js-getters-and-serialization` | Getters and serialization boundaries | `cls-json-getter-009`, `cls-getter-side-010`, `cls-fromjson-011` |
| `js-class-or-functions` | Class or plain functions? | `js-class-when-018` (moved from `js-classes`), `cls-choose-reasons-012`, `cls-choose-throwaway-013` |

`js-classes` moved out of the "Everyday modern JavaScript" topic. Its
"when to use a class" paragraph moved to `js-class-or-functions`, and it now
covers brand checks instead. The modules link to `js-json`, `js-error-objects`,
`js-this-and-arrows` and `js-pure-functions` rather than repeating them.
New questions live in `classes-review.yaml`; the concept check is
`classes-concept-check.yaml` (six questions, skills exactly
`[javascript.classes, javascript.encapsulation]`).

### Additions to existing topics

| Module id | Subject / topic | Title | Teaches | Neighbours to link, not repeat |
|---|---|---|---|---|
| `arch-inheritance-depth` | `engineering.architecture` / topic holding `arch-composition` | When inheritance hurts | fragile base classes, `super` chains, "has-a" via an injected collaborator, when one level of `extends` is fine (built-in errors, framework base classes) | `arch-composition` (function wrappers) |
| `arch-constructor-injection` | same topic, after `arch-dependencies` | Constructor injection | dependencies arrive through the constructor; no `new` or globals inside; fail fast on a missing dependency; fakes in tests | `arch-dependencies` (interfaces, adapters) |
| `js-lifecycle-and-teardown` | `javascript.async` / `requests-in-practice` | Lifecycle and teardown | explicit states, idempotent `dispose()`, one `AbortController` as the teardown handle (`addEventListener(…, { signal })`, abort cancels fetches too) | `js-cancellation-and-timeouts` |
| `js-observable-objects` | `engineering.architecture` / topic holding `arch-events-and-state` | Observable objects | `subscribe` returns `unsubscribe`, notify after the change with a snapshot, mutating listeners during notify, one listener's error must not starve the rest | `arch-events-and-state` (event bus) |
| `js-owning-in-flight-requests` | `javascript.async` / `requests-in-practice`, after `js-stale-responses` | Objects that own their requests | a `#controller` field; abort the previous request on a new one and on `dispose()`; tell `AbortError` apart from real failures | `js-stale-responses`, `js-cancellation-and-timeouts` |

### Quiz sets (`content/knowledge/javascript/`)

- `classes-review.yaml` *(MR 1)*: 13 new reinforcement questions for the
  Section A modules.
- `class-design-review.yaml`: holds the reinforcement questions for the five
  additions (about 14).
- `classes-concept-check.yaml` *(MR 1)*: `mode: checkpoint`,
  `purpose: concept-check`, `evidenceSequenceId: classes-v1`; six questions.
- `class-lifecycle-concept-check.yaml`: the same for `class-lifecycle-v1`.

Every module question needs per-option `feedback`. Every predict-output
program must run under the gate's Node `vm`, which provides `AbortController`,
so cancellation programs work there even though QuickJS lacks it.

## Delivery

Each MR is its own branch and PR, runs `pnpm content:gate` and the full test
suite, and merges independently.

| MR | Contents | Status |
|---|---|---|
| **1. Foundations** | skills `javascript.classes` and `javascript.encapsulation`; `classes` section after `errors-and-debugging`; five Knowledge modules (four new, `js-classes` narrowed); `classes-review`; `classes-concept-check`; `subjects.yaml` topic | delivered |
| **2. Evaluator `AbortController` compatibility** | `abortControllerPrelude()` and an `EventTarget` shim in `language-javascript`, injected by the server QuickJS evaluator; parity tests that run the same programs in the browser Worker and in QuickJS and compare results | delivered (#32) |
| **3. Advanced class design** | skills `dependency_injection`, `resource_lifecycle`, `cancellation`; `class-design` section after `software-design`; five Knowledge additions; `class-design-review`; `class-lifecycle-concept-check` | delivered (#39) |
| **4. Projects** | an application built from the `class-design` patterns: Delivery Tracker (`js-project-delivery-tracker`), specified in docs/37, with its runtime prerequisite (#45) | delivered (#46) |

Interview references ride along with MR 3: `bank-javascript-references`
includes both classes quiz sets and concept checks, plus `js-cls-003`, `-005`,
`-008`, `-103`, `-107` and `-109` as live-coding items. `coverage-targets.yaml`
tracks algorithm patterns, not skills, so it needs no entries. Do not inflate
`coverage-baseline.yaml`.

Per-item loop: `pnpm content:new learn --archetype <a> --id <id> --module <section>`,
then `pnpm content:validate:target --id <id>`, then the fixture suites
(`packages/evaluators` `curriculum-fixtures.test.ts`, `apps/server`
`authoritative-fixtures.test.ts`) so every reference passes and every
rejected fixture fails in both hosts.

Every challenge meets the Learn gate: 1–3 `examples`, 2–4 `references`, a
full four-level hint ladder (L1–L2 at least 70 characters of prose, L3 a
blueprint, L4 explained code), plus a reference, at least one accepted and at
least one authored rejected fixture.

## Open questions

None outstanding; see the decisions at the top.
