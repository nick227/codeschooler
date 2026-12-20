# 40 — Hands-on React

Status: **delivered.** R0–R5 are merged or in review; decisions are recorded
under *Decisions*, and the runtime is described under *R1 as built*.

Related: [`docs/39-typescript-hands-on-plan.md`](39-typescript-hands-on-plan.md)
(the compiler this plan reuses, and the delivery pattern it copies),
[`docs/12-evaluation-language-platform.md`](12-evaluation-language-platform.md),
[ADR 0001](adr/0001-execution-judgment-submission.md).

## Goal

Learners can write React components in the Code Workspace, see them run in the
preview, and get the same graded feedback as JavaScript and TypeScript: a
check in the browser for quick feedback, and an independent check on the
server for progress and XP.

## Feasibility test (done)

The open question was whether React could run in the server's QuickJS
sandbox, which uses a simplified document instead of a real browser. A
throwaway test answered it. Nothing from it is committed.

| Question | Result |
|---|---|
| Does React 18 load in QuickJS? | Yes. The production builds of `react` and `react-dom` (142 KB together) load and parse in about 50 ms once warm, 110 ms cold, well inside the 2-second limit and the 16 MB memory limit. |
| Does it render and respond to events? | Yes. A component with `useState`, a click handler, a controlled input and a `useEffect` with cleanup rendered, updated after a click and after typing, ran its effects and cleanups in order, and unmounted to an empty container. |
| What does the simplified document lack? | Six small things: `ownerDocument` on elements and text nodes, `namespaceURI` on elements, a global `window`, an `HTMLIFrameElement` constructor, and `oninput` on the document. Without `oninput`, React falls back to an old event path and typing never reaches `onChange`. |
| How do React's timers run on the server? | React's scheduler falls back to `setTimeout` there. Evaluation already uses a deterministic clock, so checks step it (`__ct_timers.runPending()`) instead of waiting. |
| Can the existing compiler handle JSX? | Yes. The TypeScript compiler compiles `.tsx` and `.jsx` in both JSX modes. The modern mode imports `react/jsx-runtime`, which is a few lines on top of `React.createElement`. |
| Can React travel inside the learner's code? | No. The server rejects code over 100 KB, so the runtime has to provide React itself, the same way it provides `virtual:server`. |

**Version:** React 18.3.1, the version the app already uses. React 19 no
longer ships the single-file builds this approach relies on; moving to it
later means building those files ourselves.

## Runtime design (MR R1)

### React is provided by the runtime

- The linker gains built-in modules for `react`, `react-dom/client` and
  `react/jsx-runtime`. Each is a thin module that exports from the React
  build, like `virtual:server` today. Any other package import stays an error
  with a plain message.
- **Preview:** the browser inlines the React builds into the preview page,
  because the preview's security policy allows only inline scripts. They load
  only when a challenge or project uses React.
- **Server:** QuickJS evaluates the React builds before the learner's code,
  after the simplified document. Because the builds come from the runtime,
  they don't count toward the 100 KB limit.
- **Single-file challenges** may import from `react` and `react-dom/client`.
  Other imports stay blocked, as in TypeScript challenges today.

### Simplified document

Add the six missing pieces listed above to the minimal DOM, with tests in the
existing browser, Node and QuickJS parity suites. They are general DOM
features, so JavaScript challenges can rely on them too.

### Compiler

- `.tsx` and `.jsx` files compile with `jsx: react-jsx`.
- React's type declarations (`@types/react`, `@types/react-dom`, about 36 KB
  gzipped) load with the compiler for React work only.
- Line numbers stay on the learner's own lines, using the existing
  line-preserving compile.
- The editor highlights JSX and underlines type errors in `.tsx` files.

### Checking components: a new `renders` check

Most Learn checks call a function and compare its return value. A component
is checked by using it, so R1 adds one check type:

```yaml
- type: renders
  component: Counter
  props: { label: Clicks }
  steps:
    - click: { role: button, name: Add }
    - type: { label: Name, value: Ada }
  expect:
    - hasText: { selector: p, equals: "Clicks: 1 Ada" }
  label: Clicking Add and typing a name update the text
```

The check mounts the component in a fresh container, runs each step, lets
React finish its updates (stepping the deterministic clock), then compares the
expected text, attributes or element counts. It finds elements by role, label
and text where possible, the way a user would, and falls back to CSS
selectors. After the check, it unmounts the component and removes the
container.

In Projects, the check file (`/__checks__/app.js`) imports the learner's
components and exports them, so `renders` checks can mount them by name.

### Parity

A shared React test set runs in Node, in QuickJS and in Chromium and Firefox,
like the TypeScript and abort-signal sets. Every authored solution and wrong
solution must get the same result in the browser and on the server.

### Limits

- **Server time:** React adds about 50 ms per check. A project with many
  checks stays well inside the 2-second cap; the parity tests record the
  slowest case.
- **Download:** about 47 KB gzipped for React plus 36 KB for its types, on
  top of the TypeScript compiler, loaded only for React work and cached.

### What this can't check

The simplified document has no layout, so checks can't measure size or
position, and CSS is not applied. React checks cover behaviour: what renders,
what changes after an event, and what an effect cleans up. Layout stays in
the browser tests.

## R1 as built

What changed or was settled while building the runtime:

- **Package:** `packages/language-react` holds the React bootstrap, the
  `renders` helper, React's types and the parity set. The compiler imports
  only its small `modules` entry, so JavaScript and TypeScript work never
  downloads React or its types; a browser test checks this.
- **Scheduling:** React picks how to schedule updates when it loads. The
  bootstrap hides `MessageChannel` and `setImmediate` while React loads, so
  React uses timers, which are the deterministic clock during checks. React
  challenges and projects must therefore turn timers on.
- **Validation:** the content gate rule `react_runtime` requires React
  challenges to be TypeScript, run in the DOM and have timers on, and allows
  `renders` checks only in React challenges.
- **Single-file imports:** React imports are replaced in place with reads
  from the module table, keeping every line where it was. A JSX expression
  that spans several lines compiles to one, so a runtime error inside it
  reports the line where it starts. Type errors keep exact lines.
- **Type tests** in React challenges and projects are checked as TSX, so they
  can render components, for example to prove a required prop is required.
- **`csstype`** (the CSS types `@types/react` uses) is replaced by a small
  stand-in, which keeps the download down. `style` props accept any CSS
  property name without autocompletion of values.
- **Projects:** an application opts in with `runtime.libraries: [react]`.
  `./App.js` finds `App.tsx`, as with `.ts`. The preview loads React before
  the app's script.
- **No visible preview in Learn.** As with other DOM challenges, a single-file
  React challenge shows its check results, not a rendered page. Projects show
  the running app.

## Curriculum

React sections follow the TypeScript sections in `javascript-fundamentals`,
the same placement docs/39 chose.

| | Section A: `react-foundations` | Section B: `react-effects-and-data` |
|---|---|---|
| Teaches | components and JSX; props; state with `useState`; events; lists and keys; conditional rendering; controlled forms | effects and cleanup; fetching with `AbortController`; lifting state up; `useReducer`; context; custom hooks |
| Size | about ten challenges, ending in an independent challenge | the same |
| Evidence sequence | `react-foundations-v1` | `react-effects-v1` |
| Concept check | `react-foundations-concept-check` | `react-effects-concept-check` |

**Section A (R3, delivered):** `react-foundations` has ten challenges in six
lessons: components and JSX, state and events, lists and keys, conditional
rendering, controlled forms, and the independent "Ticket Selector". Each
wrong solution targets one mistake, such as a local variable instead of
state, three updates from one snapshot, changing state in place, `count &&`
rendering a stray 0, or an input without `value`. The concept check is
`react-foundations-concept-check`.

**Section B (R4, delivered):** `react-effects-and-data` has ten challenges
in six lessons: effects and cleanup, fetching data, lifting state up,
reducers, context and custom hooks, and the independent "Order Search".
It ties back to the classes work: an effect that starts a request returns a
cleanup that aborts it, the same rule the Delivery Tracker taught with
`dispose()`.

- **No network.** Learn challenges have no `fetch`, so each data challenge
  includes a small simulated server (`fetchShipment`, `searchOrders`) that
  answers after a timer and honours an `AbortSignal`. The deterministic
  clock makes races exact: the "Cancel the Old Request" check switches ids
  50 ms into a 300 ms request.
- **Leaks are visible.** A request that keeps running after a cleanup still
  owns a timer, so `activeTimers: 0` tells a real abort apart from a flag
  that only ignores the late answer.
- **Wrong solutions** each fail only the check aimed at their mistake: no
  cleanup, a stale interval value, empty dependencies, an unhandled
  rejection, a cancellation shown as an error, copying props into state,
  a reducer that changes its input, prop drilling, and a hook typed `any`.
- **Concept check:** `react-effects-concept-check`.
- **Interview:** `banks/react-references.yaml` references all three React
  quiz sets and six challenges. The React interview's live coding now uses
  React challenges, and the Interview editor loads React and highlights TSX
  for them. TSX and JSX snippets count as TypeScript and JavaScript for the
  interview scope rule.
- **Runtime fixes the section exposed:** an unknown JSX prop now reads
  "This component has no prop named filter. …", and a count of one reads
  "Expected 1 list item", not "Expected 1 the list item".

**Knowledge (R2, delivered):** the React subject (`react.fundamentals`) has
one topic, *React essentials*, with three modules: `react-components-and-props`,
`react-state-and-rendering` and `react-effects-and-cleanup`. Their nine
questions are in the `react-review` quiz set. New skills: `react.components`,
`react.state` and `react.effects`; Sections A and B build on them. The work
touches no part of the Knowledge Introduction module.

**Project (R5, delivered):** the **Team Task Board**
(`js-project-react-task-board`), built across several `.tsx` files with the
simulated server. Four milestones:

1. **Load the Board:** an effect in `useBoard.ts` loads the tasks and aborts
   the request when the board goes away.
2. **Filter by Assignee:** the filter is lifted into `Board.tsx`;
   `AssigneeFilter` becomes controlled, and `filters.ts` derives each column.
3. **Move Tasks Optimistically:** `boardReducer.ts` gains `moved` and
   `moveFailed`; `move` shows the change at once and undoes it, with a
   message, when the server refuses to move a locked task.
4. **Load the Task Detail Panel:** `TaskDetail.tsx` loads the open task's
   activity and cancels the request when another task opens or the panel
   closes.

- **Context:** the API reaches components through `TaskApiContext`, so the
  page provides the real client and the checks provide a fake one whose
  answers arrive on the deterministic clock.
- **Scope change from the spec:** adding tasks was left out. It would teach
  nothing the move milestone does not, and four milestones keep the project
  the same size as the Delivery Tracker and the Ticket Inbox.
- **Overlap:** the existing JavaScript *Task Board* (`js-project-task-board`)
  is a local board with no server. The React project is a different exercise:
  server data, optimistic updates and cancellation.
- **Runtime fix:** content validation now allows an application's library
  imports (`react`, `react-dom/client`) and links them, through
  `libraryLinkerModules` in `project-runtime`, the same helper evaluation uses.

## Delivery

Each MR is its own branch and PR and passes full CI.

| MR | Contents |
|---|---|
| **R0. Spec** | this document and the feasibility test. |
| **R1. Runtime** | built-in React modules; preview and server loading; the six minimal-DOM additions; `.tsx`/`.jsx` compile and React types; editor support; the `renders` check; parity set. No curriculum. Needs approval, like #32, #45 and T1. |
| **R2. Knowledge** | a short React module in Knowledge, coordinated with the Introduction work. |
| **R3. Section A** | `react-foundations`, its evidence sequence and concept check. |
| **R4. Section B** | `react-effects-and-data`, its evidence sequence and concept check; Interview references. |
| **R5. Project** | one React application. |

## Decisions (approved 2026-12-19)

1. **Runtime:** R1 is approved as described: React 18.3.1 provided by the
   runtime, the six minimal-DOM additions, `.tsx` support with React types,
   and browser/QuickJS parity.
2. **Language:** TSX (TypeScript with JSX) for all React work.
3. **Checks:** build the declarative `renders` check (mount, click and type
   steps, assertions on what is on screen).
4. **Order:** the React Knowledge module (R2) comes before
   `react-foundations` (R3). It stays separate from the Knowledge
   Introduction work.
5. **Project:** the Team Task Board for R5.
