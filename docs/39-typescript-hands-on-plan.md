# 39 — Hands-on TypeScript

Status: **approved 2026-12-18.** Decisions are recorded under *Decisions*.
React follows this plan and gets its own spec.

Related: [`docs/12-evaluation-language-platform.md`](12-evaluation-language-platform.md)
(language adapter, sandbox), [`docs/35-js-classes-curriculum-plan.md`](35-js-classes-curriculum-plan.md)
(the delivery pattern this plan copies), [ADR 0001](adr/0001-execution-judgment-submission.md),
[ADR 0002](adr/0002-learner-safe-challenge-projection.md).

## Goal

Knowledge already teaches TypeScript in 13 lessons (`ts-*`), but learners
cannot write TypeScript anywhere. This plan adds TypeScript Challenges where
the compiler's feedback is part of the lesson: a learner writes types, sees a
type error explained in plain language, fixes it, and the checks confirm both
that the code type-checks and that it behaves correctly.

TypeScript comes before React because React needs a JSX compiler, and the
TypeScript compiler already compiles JSX and TSX. The runtime work here is
reused directly by the React plan.

## What learners should be able to do

1. Annotate functions, objects and arrays, and read the errors the compiler
   reports.
2. Model data with unions and literal types, and narrow them safely.
3. Handle `null`, `undefined` and optional properties without `!`.
4. Write generic functions and use utility types to derive types.
5. Treat data from outside the program (`JSON.parse`, API responses,
   `catch` errors) as `unknown` and validate it before use.
6. Write types that reject incorrect calls, not only types that accept
   correct ones.

## Runtime design

### Two steps: type-check, then run the emitted JavaScript

A TypeScript challenge goes through two steps in each host:

1. **Type-check and emit.** The TypeScript compiler checks the learner's code
   and produces plain JavaScript. It never runs the code.
2. **Run.** The emitted JavaScript goes through the existing path unchanged:
   the Worker or DOM sandbox in the browser, and QuickJS on the server.

All existing check types keep working on the emitted JavaScript. Nothing in
QuickJS, the preludes or the sandboxes changes.

### A new package: `packages/language-typescript`

It implements the language adapter from docs/12 for TypeScript:

```ts
compile(source, { environment, typeTests }) → { js, diagnostics }
```

- It uses the official `typescript` package, pinned to one exact version, so
  the browser and the server produce the same diagnostics.
- Compiler options are fixed and not editable by learners: `strict: true`,
  `target: ES2022`, `noEmitOnError: false`, and the `lib` files for ES2022,
  plus DOM for DOM challenges.
- It runs in a browser Worker and in Node.
- `diagnostics` are translated for learners in the same way
  `language-javascript/diagnose.ts` translates syntax errors. For example,
  code 2322 becomes "This value is a string, but `total` was declared as a
  number." The compiler's original message is kept underneath.

### A new check type: `typeCheck`

```yaml
- type: typeCheck
  label: The code type-checks, and the types reject wrong calls
  typeTests: |
    // @ts-expect-error a price must be a number
    formatPrice('12')
```

- With no `typeTests`, the check passes when the learner's code has no type
  errors.
- `typeTests` is TypeScript appended to the learner's code for checking only.
  It is never run. A line marked `// @ts-expect-error` must produce an error.
  If the learner's types are too loose and the line compiles, TypeScript
  reports error 2578 ("Unused '@ts-expect-error' directive"), and the check
  fails. This is how a challenge checks that types reject misuse, the same
  way libraries test their types with `tsd` or `expect-type`.
- Behavioral checks (`functionReturns` and the rest) still run on the emitted
  JavaScript. A challenge normally has one `typeCheck` and one or more
  behavioral checks.

### Browser

- The compiler loads in its own Worker, only when a TypeScript challenge
  opens, and the browser caches it. JavaScript challenges never download it.
  Measured in the production build (TypeScript 5.9.3, gzip): the compiler
  Worker is about 1.0 MB, and the lib files add about 140 KB for Worker
  challenges or about 310 KB for DOM challenges.
- The editor uses CodeMirror's TypeScript mode
  (`javascript({ typescript: true })`) and shows type errors under the code,
  checked about 400 ms after the learner stops typing.
- **Run** shows type errors and still runs the emitted code, as `tsc` does
  with `noEmitOnError: false`. A beginner can then see that a type error does
  not stop JavaScript from running, which is a common misunderstanding.
  **Submit** requires every check to pass, including `typeCheck`.

### Server

- The authoritative check compiles the submitted source with the same pinned
  compiler in Node, then runs the emitted JavaScript in QuickJS as today.
- Compiling reads the source but never executes it. It is still capped: a
  source size limit (64 KB), a 2-second type-checking limit, and no access to
  the file system beyond the bundled `lib` files. The time limit uses the
  compiler's cancellation token, which the checker polls as it works;
  TypeScript's own limits on type instantiation depth and count bound the work
  inside a single declaration.
- Clients never send emitted JavaScript or diagnostics. The server derives
  both from the source, as it already does for pass/fail.

### Parity

A shared corpus of TypeScript programs, each with expected diagnostic codes
and expected output, runs in Node and in Chromium and Firefox through the real
Submit path. It follows `abortParityCorpus.ts`. Both hosts use the same
compiler version, so diagnostics must match exactly.

### Content model

- `language` on a challenge becomes `'javascript' | 'typescript'`. All
  existing content stays `javascript`.
- `typeCheck` is added to `CHALLENGE_CHECK_TYPES`, the OpenAPI enum and
  `packages/evaluators` together, as `check.ts` requires.
- The fixture suites compile and type-check every reference, accepted and
  rejected solution in both hosts. A TypeScript rejected fixture may fail on
  `typeCheck` alone; that is often the mistake being taught.
- `content:gate` reports a TypeScript challenge with no `typeCheck` check,
  and a JavaScript challenge that uses one (`language_checks`).
- Challenges run as one script, so `import` and `export` produce a plain
  error instead of a runtime failure. Projects (MR T4) add modules.
- Because a challenge is a script, its top-level names share one scope with
  the browser globals in the `webworker` and `dom` libs. Declaring a top-level
  `name`, `status`, `length` or `close` is a type error (2451). Authors should
  avoid those names in starters and type tests; learners get a message that
  names the clash.

### TypeScript projects (MR T4a)

A project is TypeScript when its milestone challenges are
`language: typescript`. Its `.ts` files go through one extra step before the
existing linker, in the browser (compiler Worker) and on the server (Node),
through the same `prepareProjectFiles` in `packages/evaluators`:

1. **Type check, across files.** The compiler sees the learner's files and the
   check files together. Imports are written the way tsc expects for ES
   modules: `./store.js` finds `store.ts`. JavaScript files, such as a
   provided server or the check harness, are read for their types but never
   reported. `isolatedModules` is on, because each file is compiled on its
   own; re-exporting a type needs `export type`. `virtual:server` has types,
   so a server written in TypeScript is checked too.
2. **Compile each file, keeping lines.** `transpilePreservingLines` emits each
   statement on the line it had in the `.ts` file (type-only lines become
   blank), so runtime errors and the linker's line map point at the learner's
   code. Single-file challenges use it too.
3. **Link.** The linker resolves `./store.js` to the compiled `store.ts` when
   no real `store.js` exists. Nothing else in the linker changed.

Type tests for a project milestone are checked as one more file,
`/__checks__/types.test.ts`, and may import the learner's modules by absolute
path (`import { loadTickets } from '/js/client.js'`). Like single-file
challenges, type errors are shown but do not stop the preview or the checks.
Limits: 256 KB of TypeScript per project, 4 seconds of type checking.

For content tooling, the loader links TypeScript project fixtures from
compiled files and keeps the original files on each fixture
(`projectFiles`, never authored), so the fixture suites in Node and QuickJS
type-check them the same way a submission is checked.
`TYPESCRIPT_PROJECT_PARITY` is a small project that both suites judge.

## Curriculum

Two new Challenges sections in the existing `javascript-fundamentals` track,
placed after `class-design`. A separate track would need navigation work,
because several pages assume one track (see *Open questions*).

| | Section A: `typescript-foundations` | Section B: `typescript-modelling` |
|---|---|---|
| Teaches | goals 1–3 | goals 4–6 |
| Lessons | annotations and inference; typing functions; object types and arrays; unions, literals and narrowing; null and optional values | generics; deriving types and utility types; discriminated unions; validating `unknown` data; types that reject misuse |
| Evidence sequence | `ts-foundations-v1` | `ts-modelling-v1` |
| Concept check | `ts-foundations-concept-check` | `ts-modelling-concept-check` |
| Knowledge links | the existing `ts-*` lessons; new questions only where a challenge needs them | the same |

Each section has about ten challenges and follows the Learn gate: 1–3
examples, 2–4 references, a four-level hint ladder, a reference solution, at
least one accepted solution and at least one authored rejected fixture.
Existing skills `typescript.types`, `typescript.narrowing` and
`typescript.generics` cover most of it. New skills, such as one for
validating `unknown` data, are added only where none fits, in the MR that
first uses them.

Typical challenge shapes:

| Shape | Example | What fails |
|---|---|---|
| Fix the type error | a function returns `string \| undefined` where `string` is promised | `typeCheck` |
| Annotate so misuse is rejected | `formatPrice(cents: number)`, with type tests that pass a string | `typeCheck` through an unused `@ts-expect-error` |
| Narrow, then use | handle a `Shape` union with a `switch` on `kind` and an exhaustive `never` check | `typeCheck` when a case is missing; `functionReturns` for the values |
| Validate outside data | parse a JSON order as `unknown`, check it, then return a typed `Order` | `functionReturns` on bad input; `typeCheck` if `any` leaks through |

## Delivery

Each MR is its own branch and PR and passes full CI.

| MR | Contents |
|---|---|
| **T1. Runtime** | `language-typescript` package; the `typeCheck` check type; browser compiler Worker and editor diagnostics; server compile step; parity corpus; docs/12 update. No curriculum. **Delivered.** |
| **T2. Section A** | `typescript-foundations`, its evidence sequence and concept check. **Delivered:** eleven challenges in six lessons (`ts-fnd-001`–`010`, transfer `ts-transfer-foundations-011`), `ts-foundations-v1`, `ts-foundations-concept-check`. Each rejected fixture fails only the check aimed at its mistake. |
| **T3. Section B** | `typescript-modelling`, its evidence sequence and concept check; Interview references. **Delivered:** eleven challenges in five lessons (`ts-mod-001`–`010`, transfer `ts-transfer-modelling-011`), `ts-modelling-v1`, `ts-modelling-concept-check`. TypeScript is now executable in Interview: `banks/typescript-references.yaml` adds both concept checks and six live-coding challenges, the TypeScript blueprint gained a live-coding section, and validation requires a live-coding item to carry its challenge's language. |
| **T4a. Project runtime** | multi-file TypeScript in Projects (see *TypeScript projects* above). **Delivered** in this MR. |
| **T4b. Project** | the Support Ticket Inbox application (decided 2026-12-18). **Delivered:** `js-project-ticket-inbox`, four milestones (model tickets as a union and parse unknown data; an API client that returns Results; a generic store and selectors; actions per status), a JavaScript simulated server with an old record that has no status, and a browser test that drives the finished app and a TypeScript Check. |
| **R0. React spec** | starts after T1, reusing its compiler for JSX |

## Decisions (approved 2026-12-18)

1. **Runtime:** MR T1 is approved as described, with type checking in both
   the browser and the server.
2. **Download size:** accepted. The compiler loads only for TypeScript
   challenges and is cached.
3. **Run with type errors:** Run shows the errors and still runs the emitted
   code. Submit requires `typeCheck` to pass.
4. **Placement:** two sections in `javascript-fundamentals`, after
   `class-design`.
