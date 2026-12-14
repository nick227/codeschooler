# 34 — Knowledge curriculum roadmap

Status: **proposed, for review.** The Web & HTTP pilot (docs/33) is approved;
this plans the rest of the library.

Knowledge becomes a technical library a developer can read for weeks: about
**14 subjects, 41 topics and 83 lessons** (81 of them new), written from scratch where the
subject needs it. The 53 existing question sets are raw material, not the
outline. Some of their questions are worth keeping and are listed by lesson
below; many test one Learn or Interview problem rather than a concept, and
those are consolidated or retired.

Contents: [principles](#principles) · [what exists](#what-exists-today) ·
[the library](#the-library) · [missing foundations](#missing-foundations) ·
[visuals](#visual-plan) · [identifiers and progress](#identifiers-and-progress) ·
[batches](#implementation-batches) · [open questions](#open-questions)

## Principles

1. **Subjects are what a developer needs to understand**, not where questions
   happen to live. Each lesson answers one question a working developer asks
   ("why did my `await` run later than I expected?").
2. **Reading first.** A lesson must be worth reading with no questions at all.
   Questions are written *after* the lesson, from its text.
3. **Structure follows the subject.** Some lessons are long and visual (the
   event loop); some are short and precise (equality). Embedded checks only
   where stopping helps. No quotas.
4. **Visuals where they teach**: anything with time (sequences), space (memory,
   layout), structure (trees, graphs, URLs) or magnitude (complexity, latency).
5. **Connect outward.** Every lesson links the Learn section that practises it,
   the Projects that use it and the Interview subject that asks about it.
6. **No new infrastructure** beyond small additive content fields. Everything
   below fits the lesson schema built for the pilot.

## What exists today

| Kind | Count | Useful as |
|---|---|---|
| Knowledge question sets | 53 (208 questions) | Question raw material. 7 are Learn checkpoints, 25 are algorithm-problem reviews. |
| Knowledge lessons | 2 (Web & HTTP) | The model for everything below. |
| Learn sections | 21 (≈ 300 challenges) | Practice for nearly every lesson. |
| Interview problems | 109 pattern problems | Applied practice for the algorithms subjects. |
| Projects | 10 applications | Where lessons get used in a whole program. |
| Interview subjects | 19, 16 blueprints | Related mock interviews, by subject. |
| Skills | 80 canonical skills | Lesson `skills`, shared with Learn and mastery. |

**Assessment of the 53 sets.**

- **Keep and fold (20 sets).** Questions about concepts that read well
  after a lesson, such as `async-advanced-review`, `closures-errors-review`,
  `modern-es6-scenarios`, `testing-fundamentals-review`, `dom-browser-review`,
  `databases-and-data-review`, `software-composition*` and
  `engineering-practices-review`. Rewrite weak wording and add answer-specific
  feedback.
- **Consolidate (25 algorithm sets).** Each reviews two to eight specific
  problems ("Circle DP, Intervals, Scheduler & BST Review"). Their useful
  questions ask *why a pattern applies*. Those move into the pattern lessons
  below; problem-recall questions are retired from Knowledge. They stay
  available to Interview, which imports sets by id.
- **Learn checkpoints (7 `*-concept-check` sets, 2 questions each).** Too thin
  for a lesson. Their questions join the matching language lesson's
  reinforcement where they fit, and are retired otherwise.
- **Generic filler (`javascript-fundamentals-review`, 2 questions).** Retire.

## The library

The tables list each subject's topics and lessons. Ids are permanent once
published. "Folds" names the sets whose questions a lesson reuses.
**New** marks material no set covers today.

### 1. How JavaScript runs — `javascript.runtime` (new subject)

The mental model everything else rests on. Today nothing teaches it.

| Topic | Lesson id | Lesson | Folds | Visuals |
|---|---|---|---|---|
| Values and memory | `values-and-references` | Values, references and copying **New** | — | Memory diagram: stack slots pointing at heap objects; "copy" vs "same object" |
| | `equality-and-coercion` | Equality, truthiness and coercion | `values-operators-concept-check`, `conditionals-review` | Truthiness table; `==` coercion steps |
| Execution | `call-stack-and-errors` | The call stack, and how errors travel **New** | part of `closures-errors-review` | Stepped call stack with a thrown error unwinding |
| | `event-loop` | The event loop: tasks, microtasks and rendering **New** | `async-promises-check` | Stepped sequence: stack, microtask queue, task queue, render; timeline chart |
| | `garbage-collection` | Garbage collection and memory leaks **New** | — | Reachability graph; leak via forgotten listener |

Related: Learn `values-and-operators`, `scope-and-closures`, `async-and-apis`;
Interview `javascript-core`, `language-features`; Project `click-counter`.

### 2. The JavaScript language — `javascript.fundamentals`

| Topic | Lesson id | Lesson | Folds | Visuals |
|---|---|---|---|---|
| Building blocks | `variables-and-bindings` | `let`, `const` and what a binding is | `variables-concept-check` | Binding → value diagram; TDZ timeline |
| | `control-flow` | Branches and loops that say what they mean | `conditionals-concept-check`, `loops-concept-check`, `loops-iteration-review` | Flowchart per loop form; off-by-one table |
| Functions | `functions-and-parameters` | Functions, parameters and return values | `functions-concept-check`, `functions-scope-check` | Annotated function anatomy |
| | `scope-and-closures` | Scope and closures | `closures-errors-review` | Nested scope boxes; closure keeping a variable alive |
| | `this-and-arrow-functions` | `this`, arrow functions and `bind` **New** | part of `modern-es6-scenarios` | Comparison: call-site `this` vs lexical `this` |
| Objects | `objects-and-prototypes` | Objects, prototypes and classes **New** | — | Prototype chain lookup, stepped |
| | `modern-syntax` | Destructuring, spread and optional chaining | `modern-es6-scenarios` | Before/after comparisons |
| | `modules` | Modules: `import`, `export` and why they exist **New** | — | Module graph |

Related: Learn `getting-started`, `variables-and-functions`, `decisions`,
`loops-and-iteration`, `modern-js-situational`; Interview `javascript-core`,
`functions-scope`; Projects `tip-calculator`, `filtered-list`.

### 3. Working with data — `javascript.collections`

| Topic | Lesson id | Lesson | Folds | Visuals |
|---|---|---|---|---|
| Arrays | `arrays-in-practice` | Arrays: indexing, mutation and copies | `arrays-objects-review`, `collections-concept-check` | Index anatomy; mutate vs copy comparison |
| | `map-filter-reduce` | Transforming arrays with map, filter and reduce | `array-methods-concept-check` | Pipeline diagram; reduce accumulator stepper |
| | `grids-and-matrices` | Grids and matrices: rows, columns and neighbours | `matrices-intro-review`, part of `interview-matrix-window-design-review` | Grid anatomy with row/column indices; transpose stepper |
| Keyed data | `objects-maps-and-sets` | Objects, Map and Set: choosing a keyed structure | part of `data-structures-algorithms-review` | Comparison table; lookup cost chart |
| | `json-and-serialization` | JSON: what survives the round trip **New** | — | Value → text → value with lost types |
| Immutability | `immutable-updates` | Updating nested data without surprises **New** | — | Structural sharing tree |

Related: Learn `collections-and-objects`; Interview `collections`; Projects
`shopping-cart`, `expense-tracker`, `task-board`.

### 4. Asynchronous JavaScript — `javascript.async`

| Topic | Lesson id | Lesson | Folds | Visuals |
|---|---|---|---|---|
| Promises | `promises` | Promises: a value that arrives later | `async-advanced-review` | State diagram pending → fulfilled/rejected |
| | `async-await` | `async`/`await` and error handling | `async-advanced-review` | Sequence diagram; try/catch around await |
| Concurrency | `running-work-in-parallel` | `Promise.all`, `allSettled`, `race` and `any` **New** | — | Timeline chart: sequential vs parallel |
| | `cancellation-and-timeouts` | Timeouts, cancellation and `AbortController` **New** | — | Stepped sequence with abort |

Prerequisite: `event-loop`. Related: Learn `async-and-apis`; Interview `async`;
Projects `http-toolkit`, `crud-app`.

### 5. The browser — `dom.manipulation`

| Topic | Lesson id | Lesson | Folds | Visuals |
|---|---|---|---|---|
| The DOM | `the-dom-tree` | The DOM: a tree you can change | `dom-browser-review` | DOM tree beside its HTML |
| | `events` | Events, bubbling and delegation **New** | part of `dom-browser-review` | Capture/target/bubble path stepper |
| | `forms-and-input` | Forms, input and validation **New** | — | Annotated form |
| Rendering | `how-browsers-render` | From HTML to pixels **New** | — | Pipeline: parse → style → layout → paint → composite |
| | `accessibility-basics` | Accessible interfaces: semantics, focus and labels **New** | — | Accessibility tree beside the DOM |
| Storage | `browser-storage` | Cookies, localStorage and sessionStorage **New** | — | Comparison table: lifetime, size, sent to server |

Related: Learn `dom-and-browser`; Interview `dom`, `frameworks`; Projects
`click-counter`, `form-builder`, `filtered-list`.

### 6. Web & HTTP — `engineering.http` (pilot subject, extended)

| Topic | Lesson id | Lesson | Folds | Visuals |
|---|---|---|---|---|
| Requests and responses | `http-methods-and-status` | *Published (pilot)* | — | — |
| | `headers-and-content-types` | Headers, content types and negotiation **New** | — | Annotated headers |
| Addressing and routing | `urls-queries-and-routing` | *Published (pilot)* | — | — |
| State on the web | `cookies-and-sessions` | Cookies, sessions and tokens **New** | — | Sequence: login, Set-Cookie, later request |
| | `http-caching` | Caching: `Cache-Control`, ETags and freshness **New** | — | Sequence with 304; freshness timeline |
| Designing APIs | `rest-api-design` | Designing a REST API people can use **New** | — | Resource tree; method × resource table |
| | `cors` | CORS: why the browser blocked your request **New** | — | Preflight sequence diagram |

Related: Learn `web-and-http`, `async-and-apis`; Interview `http-apis`;
Projects `http-toolkit`, `crud-app`, `auth-app`.

### 7. Web security — `engineering.security` (new subject)

| Topic | Lesson id | Lesson | Folds | Visuals |
|---|---|---|---|---|
| Trust boundaries | `untrusted-input` | Treat every input as untrusted **New** | — | Trust boundary diagram |
| | `xss` | Cross-site scripting and output encoding **New** | — | Sequence: injected script runs in a victim's page |
| | `csrf-and-samesite` | CSRF and SameSite cookies **New** | — | Sequence: forged request carrying a cookie |
| Identity | `passwords-and-authentication` | Storing passwords and signing people in **New** | — | Hash + salt pipeline |
| | `authorization` | Authorization: who may do what **New** | — | Role × action table |

Related: Interview `security`; Project `auth-app`.

### 8. Data structures — `algorithms.data_structures` (new subject)

| Topic | Lesson id | Lesson | Folds | Visuals |
|---|---|---|---|---|
| Linear | `arrays-and-linked-lists` | Arrays and linked lists | `data-structures-algorithms-review` | Memory layout comparison; pointer stepper |
| | `stacks-and-queues` | Stacks and queues | part of `stack-sort-window-review` | Push/pop and enqueue/dequeue stepper |
| | `hash-maps` | Hash maps and why lookup is fast **New** | — | Buckets diagram; collision |
| Hierarchies | `trees-and-bsts` | Trees and binary search trees | `trees-graphs-review` | Tree with in-order walk |
| | `heaps` | Heaps and priority queues | `heaps-intro-review`, `heaps-k-closest-review`, `heaps-median-stream-review` | Array ↔ tree heap; sift-up stepper |
| | `tries` | Tries for prefix search | part of `interview-decode-trie-flow-review` | Trie of words |
| Networks | `graphs` | Graphs: modelling connections | `trees-graphs-review` | Adjacency list vs matrix |
| | `union-find` | Union-Find (disjoint sets) | `union-find-intro-review`, `union-find-provinces-review`, `union-find-swim-review` | Parent forest with path compression |

Related: Learn `data-structures`; Interview `algorithms`; problem banks by
pattern.

### 9. Algorithm patterns — `algorithms.patterns`

The 25 problem-review sets fold here. Each lesson teaches **how to recognise
the pattern** in a problem statement. One worked problem and a stepped
visualisation carry the explanation, and the lesson links the Interview
problems that use the pattern.

| Topic | Lesson id | Lesson | Folds (useful questions only) | Visuals |
|---|---|---|---|---|
| Analysis | `big-o` | Big-O: how work grows **New**, with performance content | `performance-and-complexity-review` | Growth chart: 1, log n, n, n log n, n² |
| Linear scans | `two-pointers` | Two pointers | `linear-time-patterns-review`, `leetcode-core-patterns-review` | Pointer stepper on an array |
| | `sliding-window` | Sliding windows | `linear-time-patterns-review`, `interview-greedy-window-bfs-review` | Window stepper |
| | `prefix-sums` | Prefix sums | `linear-time-patterns-review`, `interview-matrix-window-design-review` | Running-sum bands |
| | `binary-search` | Binary search, including on answers | `linear-time-patterns-review` | Halving stepper |
| | `monotonic-stacks` | Monotonic stacks and deques | `stack-sort-window-review` | Stack stepper |
| | `intervals` | Sorting and sweeping intervals | `intervals-intro-review`, `interview-circle-interval-sched-review` | Interval timeline |
| Search | `bfs-and-dfs` | Breadth-first and depth-first search | `bfs-intro-review`, `advanced-graphs-review` | Frontier expansion stepper on a grid |
| | `shortest-paths` | Shortest paths: BFS and Dijkstra | `shortest-path-intro-review` | Weighted graph with distances |
| | `topological-sort` | Ordering with dependencies | `topological-sort-intro-review`, `interview-topo-bfs-dp-design-review` | Kahn's algorithm stepper |
| | `backtracking` | Backtracking: choose, explore, undo | `backtracking-intro-review`, `dp-backtracking-review` | Decision tree with pruning |
| Optimisation | `greedy` | Greedy choices and when they are safe | `dp-trees-greedy-review` | Counterexample comparison |
| | `dynamic-programming` | Dynamic programming from recursion | `dp-backtracking-review`, `dp-trees-greedy-review` | Recursion tree → table fill |
| | `dp-on-strings` | DP on strings: LCS and edit distance | `interview-graph-list-tree-dp-review`, `interview-topo-bfs-dp-design-review` | 2-D table fill stepper |
| Overview | `choosing-a-pattern` | Reading a problem: which pattern fits? | `algorithms-patterns-review` | Decision guide table |

Problem-specific question sets not listed (e.g. `interview-hard-patterns-review`,
`interview-tree-path-lis-review`) contribute only their pattern-level
questions; the rest stay in their set for Interview to draw on.

### 10. Testing — `engineering.testing`

| Topic | Lesson id | Lesson | Folds | Visuals |
|---|---|---|---|---|
| Why and what | `what-to-test` | What a test is for, and what to test **New** | `testing-fundamentals-review` | Test pyramid as a chart of count vs cost |
| Techniques | `test-doubles` | Mocks, stubs, fakes and seams | `testing-fundamentals-review` | Comparison of doubles |
| | `testing-async-and-dom` | Testing async code and the DOM **New** | — | Sequence with awaited assertion |

Related: Learn `testing-fundamentals`; Interview `testing`.

### 11. Errors, debugging and practices — `engineering.practices`

| Topic | Lesson id | Lesson | Folds | Visuals |
|---|---|---|---|---|
| Errors | `error-handling` | Errors: throw, catch and recover deliberately | `closures-errors-review`, `engineering-practices-review` | Error path flowchart |
| Debugging | `debugging-method` | A method for debugging **New** | — | Hypothesis loop; annotated stack trace |
| Craft | `readable-code` | Readable code: names, guard clauses and small functions | `engineering-practices-review` | Before/after |
| | `version-control` | Git: commits, branches and merges **New** | — | Commit graph with a merge |

Related: Learn `errors-and-debugging`; Interview `errors-debugging`,
`practices`.

### 12. Software design — `engineering.architecture`

| Topic | Lesson id | Lesson | Folds | Visuals |
|---|---|---|---|---|
| Boundaries | `separation-of-concerns` | Separating concerns: UI, logic and data | `software-composition-review` | Layer diagram |
| | `dependency-direction` | Dependency direction and adapters | `software-composition-iii-review` | Dependency arrows before/after inversion |
| Composition | `composition-patterns` | Composing behaviour: wrappers, pipelines, events | `software-composition-ii-review` | Pipeline and pub/sub diagrams |
| State | `state-management` | Where state lives, and who may change it **New** | — | Data flow diagram |

Related: Learn `software-design`, `software-composition*`; Interview
`architecture`; Projects `task-board`, `form-builder`.

### 13. Data and persistence — `engineering.data`

| Topic | Lesson id | Lesson | Folds | Visuals |
|---|---|---|---|---|
| Relational data | `relational-modelling` | Tables, keys and relationships | `databases-and-data-review` | ER diagram |
| | `sql-queries` | Reading and writing SQL: select, join, group | `databases-and-data-review` | Join as overlapping tables |
| Doing it safely | `indexes` | Indexes and query speed **New** | — | B-tree lookup vs full scan chart |
| | `transactions` | Transactions and consistency **New** | — | Interleaving sequence diagram |
| | `choosing-a-store` | Relational, document and key-value stores | `databases-and-data-review` | Comparison table |

Related: Learn `databases-and-data`; Interview `databases`; Project
`crud-app`.

### 14. Performance — `engineering.performance`

| Topic | Lesson id | Lesson | Folds | Visuals |
|---|---|---|---|---|
| Measuring | `measuring-performance` | Measure first: profiling and timing **New** | `performance-and-complexity-review` | Flame chart illustration |
| Doing less | `memoization-and-caching` | Memoization and caching | `performance-and-complexity-review` | Cache hit/miss sequence |
| | `web-performance` | Fast pages: network, bundles and rendering **New** | — | Waterfall chart |

Prerequisite: `big-o`. Related: Learn `performance-and-complexity`; Interview
`complexity`, `system-design`.

## Missing foundations

Nothing in the current bank teaches these, and each is a frequent source of
real bugs or interview questions. They are the main reason to write new
material rather than wrap the old sets:

- How JavaScript runs: references vs values, the call stack, **the event
  loop**, garbage collection.
- `this`, prototypes and classes; modules.
- JSON and serialization; immutable updates.
- Concurrency with promises; cancellation.
- Events and delegation; rendering; accessibility; browser storage.
- Headers, cookies and sessions, caching, CORS, API design.
- **Web security** (no current coverage at all): XSS, CSRF, password storage,
  authorization.
- Hash maps, Big-O, profiling.
- Debugging method and version control.
- Indexes and transactions.

## Visual plan

Most visuals use the existing data-driven blocks, so they cost content only:

| Need | Block | Lessons |
|---|---|---|
| Things that happen in order | `sequence` (steppable) | event-loop, async-await, cookies-and-sessions, http-caching, cors, xss, csrf, transactions |
| Magnitude and growth | `chart` | big-o, running-work-in-parallel, indexes, web-performance, the test pyramid |
| Side-by-side choices | `comparison`, `table` | equality, objects-maps-and-sets, browser-storage, test-doubles, choosing-a-store |
| Parts of a thing | `anatomy`, `annotated-code` | function anatomy, headers, stack traces, SQL statements |
| Categories | `bands` | truthiness, status classes, error kinds |

Three kinds of picture need something the blocks do not do yet. Each is one
new block kind in the existing schema and renderer, not new infrastructure:

1. **Algorithm stepper** (`steps` over an array, grid or tree): pointers,
   windows, heaps, BFS frontiers, DP tables. Highest value in subjects 8–9.
   Same Back/Next/Show-all control as the sequence diagram.
2. **Tree/graph diagram** with laid-out nodes and edges: DOM tree, prototype
   chain, BST, graphs, commit graphs, module graphs.
3. **Memory diagram** (stack slots → heap objects): references, closures,
   garbage collection.

Hand-drawn SVG illustrations (registered assets) suit pictures with real
layout: the rendering pipeline, an architecture's layers, a trust boundary.
Expect roughly one per subject; each goes through normal curriculum QA for
accuracy (docs/AUTHORING.md, "Visual assets").

## Identifiers and progress

What must stay stable, and what each change does to learners' records:

| Identifier | Used by | Rule |
|---|---|---|
| Lesson id | Reading progress, URLs, catalog, related links | Permanent once published. Never rename. Merging two lessons keeps the id of the one more people have read and drops the other's reading records. |
| Section id | Reading position, `#section` links | Keep when a section is edited. A removed section's saved position is ignored and the reader starts at the top. Nothing breaks. |
| Lesson revision | Reading records | Bump for a substantial rewrite. Reading progress is kept; it never affected completion. |
| Question id | Evidence, mastery, completion, Interview `retire` lists | Permanent. Rewrite in place. |
| Question revision | Completion | Bump when the correct answer or its meaning changes: the learner must answer again for completion, and mastery is kept (MR2 rule). Wording-only edits keep the revision. |
| Quiz set id | Interview banks (`javascript-references.yaml`), interview taxonomy `knowledgeSets` | Sets stay as **question storage** even when every question is taught by a lesson; a fully folded set leaves the catalog automatically. Do not move questions between set files; lessons can reference any set. |
| Category id | Catalog subjects, Projects, interview taxonomy | Add new subjects to `content/categories.yaml`. Never rename. |

**Retiring a question.** Remove it from every lesson and leave it in its set
if Interview still draws on that set. Otherwise delete it. Old evidence for a
deleted question is ignored by every reader of progress, so no data migration
is needed.

**Learners with existing progress.** A learner who completed a legacy set
keeps their evidence and mastery. When its questions move into a lesson they
count toward that lesson at the current revision. Someone who answered all of
"Heaps Intro Review" therefore arrives at `heaps` with those questions
already answered. Nobody loses history; no database migration is needed.

**Small code follow-ups** (no new services):

- Label catalog subjects from `subjects.yaml` titles instead of the
  hard-coded map in `apps/web/src/utils/topicLabels.ts`, so a new subject
  needs content only.
- The three new figure kinds above, when their batch starts.

## Implementation batches

Each batch is a reviewable pull request with desktop and mobile screenshots,
run through `pnpm content:gate`, and only then merged. Lessons go
`in-review` while being checked and `published` when ready.

| # | Batch | Lessons | Sets drawn on (approx.) | New figure work | Why this order |
|---|---|---|---|---|---|
| 0 | Web & HTTP pilot | 2 | 3 sets | — | **Done.** |
| 1 | How JavaScript runs + the language | 13 | 8 sets incl. 5 checkpoints | Memory diagram, tree diagram | Foundations every other subject cites; biggest gap. |
| 2 | Asynchronous JavaScript + collections | 10 | 6 sets | — (uses sequence, chart) | Builds on the event loop; heavy Learn and Project overlap. |
| 3 | The browser + Web & HTTP completion + security | 16 | 1 set | — | Completes the web story; security has no coverage. |
| 4 | Data structures + Big-O | 9 | 9 sets | Algorithm stepper | Stepper built here, reused in batch 5. |
| 5 | Algorithm patterns | 14 | 19 sets | — (reuses stepper) | Folds most of the old bank; links all 109 Interview problems. |
| 6 | Testing, practices, design | 11 | 7 sets | — | Engineering judgement, after the language is in place. |
| 7 | Data and performance | 8 | 2 sets | — | Closes the library. |

That totals 81 new lessons. Every one of the 53 sets has a destination in the subject tables above, so none is left behind. Writing,
not code, is the work: roughly 1,500–3,000 words, 2–5 visuals and 6–12
questions per lesson. Batches 1 and 4 each add one or two figure kinds.

## Open questions

1. **New subject ids.** `javascript.runtime`, `engineering.security` and
   `algorithms.data_structures` need new categories. Is that naming
   acceptable, or should runtime fold into `javascript.fundamentals`?
2. **Learn checkpoints.** Fold their questions into lessons (proposed), or
   keep them as Learn-only checks outside Knowledge?
3. **Order of batches 3 and 4.** Swap them if interview preparation matters
   more than web depth for the next release.
