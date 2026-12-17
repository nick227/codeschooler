# 34 — Knowledge curriculum roadmap

Status: **historical curriculum inventory.** The editorial and size rules below
are superseded by [the Knowledge editorial standard](35-knowledge-editorial-standard.md).
Keep the subject organization and question identities, not the old size limits.

Earlier status: **revised for focused modules.** An earlier version planned 83 long
lessons of 1,500–3,000 words each. That overshot what Knowledge is for, so it
is replaced by this plan. The long drafts written for batches 1–5 are kept on
the unmerged branch `knowledge/longform-archive` and can be mined for wording
and figures. They are not published.

## The unit: a focused module

Knowledge is a collection of short modules. Each one teaches the material its
questions test, and nothing more.

| Element | Requirement |
|---|---|
| Title | One clearly defined concept |
| Text | 1–3 focused paragraphs |
| Visuals | 0–2, only where they explain better than prose |
| Code | At most one short example (16 lines or fewer), directly relevant |
| Questions | Reinforce what the module just said, with answer-specific feedback |
| Navigation | Unrestricted; previous and next module, related links in one line |
| Reading time | A few minutes |

No tables of contents, objectives boxes, lead illustrations, summaries,
separate "common mistakes" lists or tangents. A common mistake goes in the
prose or in a question's feedback. `content:validate` enforces the limits
(`MODULE_LIMITS` in `packages/learning-engine/src/validate.ts`), so a module
that grows too large fails the gate and must be split.

The catalog lists modules and remaining practice sets in the same plain rows
as Learn and Projects. Reading activity (visits, position, voluntary
read-marks) is still recorded but not shown in the catalog.

## How to convert a set

1. **Start from the questions.** Read the set's questions and group them by
   the concept they test. Each group of about 1–4 questions becomes one
   module.
2. **Write the module from the group.** Explain exactly what a learner needs
   to answer those questions well: the rule, why it holds, and one practical
   consequence. If a question needs material the module doesn't teach, either
   add one sentence or move the question.
3. **Fix the questions.** Rewrite obscure or trick wording, give every option
   feedback, and retire questions that test problem recall rather than a
   concept.
4. **Keep identities.** Questions keep their ids and stay in their set files.
   A set whose questions are all taught by modules leaves the catalog on its
   own.

More short modules are better than fewer large ones. Topics in
`content/knowledge/subjects.yaml` group the modules of a subject in reading
order.

## Done: Web & HTTP (`engineering.http`)

The two long pilot lessons became nine modules. All 16 questions from
`http-status-comparison`, `web-and-http-review` and `web-and-http-practice`
are taught:

| Topic | Module | Questions |
|---|---|---|
| Requests and responses | `http-methods-and-status` · HTTP methods | 1 |
| | `http-retries` · Retrying requests safely | 2 |
| | `http-status-classes` · Status code classes | 1 |
| | `http-choosing-status` · Choosing a precise status code | 3 |
| | `fetch-and-status` · Handling responses with fetch | 2 |
| Addressing and routing | `urls-queries-and-routing` · Parts of a URL | 2 |
| | `query-strings` · Query strings | 3 |
| | `http-routes` · Routes: a method and a path | 1 |
| | `route-order` · Path parameters and route order | 1 |

## Done: batch 1, Fundamentals and Control Flow

Eleven modules teach 24 of the 25 questions from the nine fundamentals and
control-flow sets, including all five Learn checkpoint sets. Every question
now has answer-specific feedback. Two were rewritten because they tested
wording rather than understanding, and their revisions were bumped:
`variables-concept-name-002` (now: reassigning a `const` throws) and
`values-operators-fn-002` (now: convert input with `Number` before comparing).

| Subject · topic | Module | Questions |
|---|---|---|
| Fundamentals · Values and variables | `js-variables` · Variables hold values | 2 |
| | `js-numbers-and-strings` · Numbers, strings and equality | 4 |
| Fundamentals · Decisions | `js-if-else` · Choosing a branch with if and else | 2 |
| | `js-truthiness` · Truthy, falsy and combining conditions | 3 |
| Fundamentals · Functions | `js-return-values` · Returning a value | 2 |
| | `js-scope-and-closures` · Scope and closures | 2 |
| | `js-callbacks` · Passing functions as callbacks | 1 |
| | `js-promises-and-await` · Promises and await | 2 |
| Control Flow · Loops | `js-counting-loops` · Counting loops and running totals | 3 |
| | `js-break-and-continue` · Stopping and skipping with break and continue | 2 |
| | `js-for-of-and-for-in` · for...of versus for...in | 1 |

Learn checkpoint sets now leave the catalog once every question is taught,
like practice sets; they stay loadable by id for Interview banks.
`javascript-fundamentals-review` stays listed until batch 2 teaches its array
index question (`fundamentals-array-002`) in Collections; Interview banks
still load the set by id, so it is kept as storage.

## Done: batches 2 to 6

Every question in every Knowledge set is now taught by a module, so no old
question set is listed in the catalog any more. The set files stay as storage
because Interview banks load them by id. Every taught question has
answer-specific feedback, and prompts that trailed off with "..." or relied on
a problem name alone are now complete questions.

| Batch | Subject | Modules | Questions |
|---|---|---|---|
| 2 | Collections | 10: array indexes, map/filter/reduce, object properties, maps and sets, grids, transpose and rotate, grid graphs, stacks, linked lists, binary trees | 31 |
| 3 | Async, Modern JS, Advanced | 8: event loop, promise chains, async errors, destructuring, references and copies, `this` and arrows, closures in practice, throwing errors | 22, plus a new `runtime-foundations-review` set of 5 |
| 4 | DOM, Testing, Practices, Architecture, Data, Performance | 15 | 31 |
| 5 | Algorithm patterns | 25 across five topics; the bracket questions joined Stacks | 123 |
| 6 | Web & HTTP: caching, cookies, CORS, XSS and CSRF | 4 | 16, in a new `web-foundations-review` set |

Revisions bumped because the meaning of a question changed:
`fundamentals-array-002` (batch 2, now about `indexOf`). Batch 6 added two
skills, `javascript.http_caching` and `javascript.web_security`. No questions
were retired: problem-specific questions became worked applications of their
pattern, which kept every learner's earlier answers counting.

## Plan by subject

Module counts are estimates from the questions in each set; the questions
decide the final split.

| Subject | Sets today | Questions | Modules (est.) | Notes |
|---|---|---|---|---|
| `javascript.fundamentals` | 8 (5 Learn checkpoints) | 19 | 6–8 | Variables, values and operators, conditionals, functions and scope, promises. Checkpoint sets keep serving Learn; modules reference their questions by id. Retire `javascript-fundamentals-review`. |
| `javascript.control_flow` | 2 (1 checkpoint) | 6 | 2–3 | Loops and iteration. |
| `javascript.collections` | 7 (2 checkpoints) | 26 | 7–9 | Array methods, objects, matrices, trees and graphs as data. Problem-recall questions in the interview review set are retired. |
| `javascript.advanced`, `javascript.modern_es6`, `javascript.async` | 3 | 12 | 4–5 | Closures, errors, destructuring and spread, promises and `await` ordering. |
| `dom.manipulation` | 1 | 4 | 2 | Events and the DOM. |
| `engineering.testing`, `engineering.practices` | 2 | 7 | 3 | Test design, debugging, code review. |
| `engineering.architecture` | 3 | 12 | 4 | Composition, separation of concerns, dependencies. |
| `engineering.data`, `engineering.performance` | 2 | 6 | 2–3 | Indexes and queries; complexity in practice. |
| `algorithms.patterns` | 25 | 116 | 25–30 | One module per pattern (two pointers, sliding window, binary search, heaps, BFS and DFS, union-find, topological sort, backtracking, greedy, DP and so on). Keep questions that ask *why a pattern applies*; retire recall of specific problems. These sets stay loadable for Interview. |

That is roughly 55–70 modules from the existing bank, against 53 sets.

**Missing foundations,** added as modules when their subject is converted,
each with new questions: the event loop, references and copying, `this`,
caching headers, cookies and sessions, CORS, and basic web security (XSS,
CSRF). Material for these exists in the archive branch and must be cut down
to module size.

## Visuals

Use a visual when it explains something prose cannot: time (`sequence`),
structure (`anatomy`, `table`), classes (`bands`) or a comparison. Make it
readable at phone width; prefer the data-driven figures over images, because
they reflow. The archive branch also holds a stepper, a graph diagram and a
memory diagram. Bring one onto main only when a module needs it, for example
the stepper for binary search.

## Identifiers and progress

| Identifier | Rule |
|---|---|
| Question id | Permanent. Rewrite in place; bump the question's `revision` only when the correct answer or its meaning changes. |
| Quiz set id | Permanent. Sets stay as question storage for Interview banks and Learn checkpoints. |
| Lesson id | Permanent once published. When a long lesson is split, the first module keeps the old id and its `revision` is bumped, as the two Web & HTTP pilot ids were. |
| Section id | A removed section's saved reading position is ignored, and reading starts at the top. |

Evidence, mastery and question history are never rewritten. A learner who
answered a set's questions finds those questions already answered in the
modules that teach them, and completion follows from the answers. No database
migration is needed.

## Batches

Each batch is one subject or a few small ones. Each batch is checked with
`pnpm content:gate`, desktop and mobile screenshots and the Knowledge browser
tests, then merged.

| # | Batch | Why this order |
|---|---|---|
| 1 | JavaScript fundamentals and control flow | Foundations; the checkpoint sets Learn already depends on. |
| 2 | Collections | Large bank, heavy Learn overlap. |
| 3 | Advanced, modern and async JavaScript | Small sets; adds the event loop. |
| 4 | DOM, testing, practices, architecture, data, performance | Small sets, one or two modules each. |
| 5 | Algorithm patterns | Largest bank; most retirements. |
| 6 | Missing web foundations | New modules: caching, cookies, CORS, security. |

## Done: Advanced JS expansion

Three batches in `javascript.advanced`, released together. Each module teaches
one method or idea before later modules combine them.

| Batch | Topic | Modules | Questions |
|---|---|---|---|
| 1 | Functions as values | 3: first-class functions, what a callback receives and returns, higher-order functions | 12, `advanced-functions-review` |
| 2 | Array methods | 9: map, filter, reduce (totals, grouping, lookup objects), find and findIndex, some and every, sort and toSorted, flat and flatMap | 36, `advanced-array-methods-review` |
| 3 | Combining functions | 7: method chaining, order of steps, composition, closures and factories, pure functions, side effects and mutation, refactoring chains | 26, `advanced-combining-functions-review` |

The existing closures module was extended in place (same id, revision 2)
rather than duplicated.

## Expansion roadmap

New subjects and topics after the converted bank, in this order. Each is split
into reviewable batches of roughly 6–8 modules, and each batch is made
available for review before the next starts. The module format, feedback
rules and identifier rules above apply unchanged. Module lists are plans; the
material decides the final split.

| # | Subject | Status | Modules | Set |
|---|---|---|---|---|
| 1 | Async JavaScript (`javascript.async`) | Done | 15 new across two topics (batches A and B) | `async-coordination-review`, `async-requests-review` |
| 2 | Errors and debugging (`engineering.debugging`, new) | Done | 5: stack traces, common TypeErrors, debugger, narrowing down, logging | `debugging-review` |
| 3 | DOM (`dom.manipulation`) | Done | 6: delegation, default actions, forms, rendering lists, UI state, accessibility | `dom-interactive-review` |
| 4 | TypeScript (`typescript.fundamentals`, new) | Done | 7: what types check, functions, object types, unions and narrowing, null safety, generics, API data | `typescript-review` |
| 5 | Modern JS (`javascript.modern_es6`) | Done | 6: spread and rest, modules, object entries, Intl, strings and regex, classes | `modern-js-review` |
| 6 | Testing (`engineering.testing`) | Done | 4: structure, async tests, test levels, what to test | `testing-practice-review` |
| 7 | SQL and databases (`engineering.data`) | Done | 6: SELECT/WHERE, GROUP BY, indexes, transactions, N+1, SQL injection | `sql-databases-review` |
| 8 | Node.js and backend (`engineering.backend`, new) | Done | 6: runtime, routing and middleware, validation, configuration, authentication, server errors | `backend-review` |
| 9 | Git and tooling (`engineering.tooling`, new) | Done | 5: commits and branches, merge and rebase, conflicts, undoing, npm | `git-tooling-review` |
| 10 | Architecture (`engineering.architecture`) | Done | 8 topics; 5 existing modules regrouped, 17 new | `architecture-design-review`, `architecture-systems-review` |

New categories (`content/categories.yaml`, with labels in `apps/web/src/utils/topicLabels.ts`): `engineering.debugging`, `typescript.fundamentals`, `engineering.backend`, `engineering.tooling`. New skills were added only where no existing skill fitted: debugging, three TypeScript skills, indexes, transactions, backend, authentication, Git workflow, package management, API design, scalability, observability and architectural decisions. No existing question, set or lesson id changed meaning in this expansion.

Later, outside JavaScript-only scope: HTML and CSS, frontend frameworks,
networking, system design, deployment and operations.

### Async batch A: what changed

`js-promise-chains` was refocused in place as "Promise return values and
chaining" (revision 2) and moved into the new `coordinating-async` topic. Its
`Promise.all` question, `async-all-002`, moved to the `Promise.allSettled`
module, where the contrast is taught. New set: `async-coordination-review`, 25
questions. The Knowledge fixture test now gives timer-based programs 150 ms to
finish instead of 20 ms.

### Async batch B: what changed

Nine modules in a new `requests-in-practice` topic: fetching API responses,
cancellation and timeouts, loading and error states, retry strategies and
backoff, race conditions and stale responses, debouncing, throttling, limiting
concurrent requests, and polling. New set: `async-requests-review`, 36
questions. No existing question or lesson changed. The Knowledge fixture test
now also provides `clearTimeout`, interval timers, `AbortController`,
`AbortSignal`, `DOMException` and `Response` to example programs.

## Done: every subject to at least 13 modules

Thin subjects were filled out to at least 13 modules each (76 new modules,
249 questions), in the same module format: one concept, 1–3 paragraphs, a
short example where useful, and three questions with feedback for every
answer. Each subject was regrouped into a few topics. No existing question,
set or module id changed.

| Subject | Before → after | Set |
|---|---|---|
| Control Flow | 3 → 13 | `control-flow-review` |
| Practices | 2 → 13 | `practices-review` |
| Performance | 2 → 13 | `performance-review` |
| Debugging | 5 → 13 | `debugging-patterns-review` |
| Tooling | 5 → 13 | `tooling-workflow-review` |
| Testing | 6 → 13 | `testing-applications-review` |
| Backend | 6 → 13 | `backend-production-review` |
| TypeScript | 7 → 13 | `typescript-modelling-review` |
| Data | 7 → 13 | `data-sql-practice-review` |
| Fundamentals | 8 → 13 | `fundamentals-values-review` |
| Modern JS | 9 → 13 | `modern-js-tools-review` |
| DOM | 9 → 13 | `dom-browser-features-review` |
| Collections | 10 → 13 | `collections-everyday-review` |

New skills: `javascript.readable_code`, `javascript.team_practices`,
`javascript.web_performance`, `javascript.build_tooling`.
