# 20 — Curriculum Quality Audit (2026-12-12; acceptance refresh MR13)

Audit of live YAML under `content/` using `pnpm content:gate`, `pnpm content:lint`, shared pedagogical findings (`packages/learning-engine/src/pedagogicalFindings.ts`), coverage gate (`gateCoverage.ts` + `coverage-baseline.yaml`), catalog inventory, and qualitative review across Learn / Projects / Interview / Knowledge.

**Product stance:** teaching platform first, practice second, assessment third. Success is what learners can demonstrably understand and build — not exercise count. Related subject matter across pillars is desirable; repeated educational *experiences* are not.

**Remediation status:** MR01–MR13 executed (see §§12–21). Remaining work is continuous authoring against known baseline gaps and warning cleanups.

---

## Executive verdict

The catalog is **structurally and pedagogically gate-green** (0 blocking errors; **25** known coverage findings + **10** pedagogical warnings after MR12). Educational quality is **substantially improved** vs the opening audit:

| Pillar | Educational purpose | Desired outcome | Scale (MR13) | Main remaining risk |
|--------|---------------------|-----------------|-------------:|---------------------|
| Learn | Guided skill development | I can implement this. | ~139 challenges / 21 sections | Early-hint dumps (warnings); more activity-form diversity |
| Projects | Practical software engineering | I can build something useful. | **11** / **36** milestones | Component System / deeper multi-surface apps |
| Interview | Independent technical problem-solving | I can solve and explain this. | **123** / patterns + LeetCode track | P1/P2 pattern gaps; explanation/design tracks empty |
| Knowledge | Conceptual understanding | I understand why this works. | **55** sets / **217** Qs | Algo review still heavy; keep growing engineering forms |

Automated pedagogy now catches thin projects, missing Interview progression, and bare early hints. It still cannot catch all observational equivalence / AST-shape defects (documented in §12).

---

## 1. Complete curriculum inventory

### Totals (live catalog)

| Asset | Count (opening) | Count (MR13) |
|-------|----------------:|-------------:|
| Skills | 80 | 80 |
| Categories | 14 | 14 |
| Learn tracks | 1 | 1 (`javascript-fundamentals`) |
| Learn sections | 21 | 21 |
| Learn challenges | 128 | ~139 |
| Projects | 9 | **11** |
| Project milestones | 23 | **36** |
| Interview problems | 115 | **123** (37 easy / 74 medium / 12 hard) |
| Knowledge quiz sets | 46 | **55** |
| Knowledge questions | 190 | **217** |

### Learn — track order, modules, activity types

Track `javascript-fundamentals` section order:

| # | Section ID | Title (abbrev) | Challenges | Dominant activity |
|--:|------------|----------------|----------:|-------------------|
| 1 | `getting-started` | Getting Started | 7 | confidence-builder / output |
| 2 | `values-and-operators` | Values & Operators | 8 | operators / comparisons |
| 3 | `variables-and-functions` | Variables & Functions | 8 | functions + 1 bugfix |
| 4 | `decisions` | Decisions | 9 | branching + **1 transfer** |
| 5 | `collections-and-objects` | Collections & Objects | 9 | arrays/objects transforms |
| 6 | `loops-and-iteration` | Loops | 7 | loop algorithms |
| 7 | `scope-and-closures` | Scope & Closures | 6 | closures |
| 8 | `errors-and-debugging` | Errors | 6 | try/catch / guards |
| 9 | `dom-and-browser` | DOM | 6 | DOM + `outputEquals` |
| 10 | `async-and-apis` | Async & APIs | 7 | promises / async |
| 11 | `data-structures` | Data Structures | 8 | Map/Set/stack/queue/list/tree |
| 12 | `algorithms-and-problem-solving` | Algorithms | 8 | search / window / recursion intros |
| 13–16 | `software-design` + composition I–III | Composition | 21 | architecture micro-APIs |
| 17 | `testing-fundamentals` | Testing | 4 | assert / mock / seam |
| 18 | `web-and-http` | Web & HTTP | 4 | method/status/query helpers |
| 19 | `databases-and-data` | Databases & Data | 4 | normalize / KV / select / join |
| 20 | `performance-and-complexity` | Performance | 4 | complexity / memo / batch |
| 21 | `modern-js-situational` | Modern JS situational | 2 | beginner array + defensive fix |

**Guidance:** guided 89 · supported 38 · independent **1** (`js-transfer-variables-008`) · assessment **0**

**Check types:** `functionReturns` 219 · `functionExists` 172 · `outputEquals` 11 · `variableExists`/`variableEquals` 4 each

**AUTHORING archetypes (heuristic from tags):** implementation ~124 · debugging ~2 · refactoring ~2 · output-prediction 0 · code-completion 0

**Runtime:** worker 122 · DOM 6

### Projects — modules & skills

| Project ID | Title | Category | Milestones | Skills (project-level) |
|------------|-------|----------|----------:|------------------------|
| `js-project-tip-calculator` | Tip Calculator | `javascript.fundamentals` | **4** (MR07) | validate + arithmetic + DOM receipt |
| `js-project-click-counter` | Click Counter | `dom.manipulation` | 3 | DOM selection/events, functions, arithmetic |
| `js-project-status-panel` | Status Panel | `dom.manipulation` | 2 | DOM selection/events, functions, strings |
| `js-project-filtered-list` | **Search Interface** (MR07) | `javascript.collections` | **4** | active + query + labels + assemble |
| `js-project-task-board` | Task Board | `engineering.architecture` | 3 | state_management, arrays, objects, closures, … |
| `js-project-shopping-cart` | Shopping Cart | `engineering.architecture` | 3 | service_layers, dependency_direction, arrays, … |
| `js-project-http-toolkit` | **API Dashboard** (MR08) | `engineering.http` | **4** | methods/status/request + view-state |
| `js-project-data-cache` | Data Cache | `engineering.data` | **4** (MR07 TTL) | KV + TTL + memo + select |
| `js-project-test-harness` | Mini Test Harness | `engineering.testing` | 3 | assertions, mocks, test_seams, … |
| `js-project-form-builder` | Form Builder (MR08) | `engineering.practices` | 3 | validate + errors + DOM feedback |
| `js-project-expense-tracker` | Expense Tracker (MR08) | `engineering.data` | 3 | ledger add + totals + summary |

**Guidance:** supported 17 · guided 6 · **all untagged** (no Project archetype tags)

**Zero Projects** in: control_flow, modern_es6, advanced, async, practices, performance, algorithms.patterns

### Interview — pattern × difficulty

| Pattern | Easy | Medium | Hard | Total | Health |
|---------|-----:|-------:|-----:|------:|--------|
| dynamic-programming | 2 | 10 | 1 | 13 | Dense (deepen-only) |
| binary-trees | 5 | 5 | 2 | 12 | Best balanced |
| backtracking | 1 | 5 | 0 | 6 | Needs hard |
| two-pointers | 3 | 2 | 1 | 6 | Needs medium |
| linked-lists | 4 | 2 | 0 | 6 | Needs medium/hard |
| bfs | 1 | 3 | 1 | 5 | On target |
| hash-maps | 3 | 2 | 0 | 5 | Needs medium/hard |
| sliding-window | 1 | 2 | 2 | 5 | Needs easy/medium |
| heaps | 1 | 3 | 1 | 5 | On target |
| greedy | 1 | 4 | 0 | 5 | Needs easy/hard |
| union-find | 1 | 3 | 1 | 5 | On target |
| intervals | 1 | 4 | 0 | 5 | Needs hard |
| topological-sort | 1 | 2 | 1 | 4 | Needs medium |
| binary-search | 1 | 3 | 0 | 4 | Needs hard |
| matrices | 1 | 3 | 0 | 4 | Needs hard |
| design | 0 | 4 | 0 | 4 | Needs hard |
| prefix-sums | 2 | 2 | 0 | 4 | Needs medium/hard |
| arrays-and-strings | 4 | **0** | **0** | 4 | **Critical thin** |
| shortest-path | 1 | 2 | 0 | 3 | Needs medium/hard |
| dfs | 0 | 3 | 0 | 3 | Needs hard |
| stacks | 1 | 2 | 0 | 3 | Needs medium/hard |
| graphs | 0 | 2 | 0 | 2 | **Critical thin** |
| sorting | 2 | **0** | **0** | 2 | **Critical thin** |

**Difficulty overall:** easy 37 · medium 68 · hard **10**  
**Progression field:** `(none)` 103 · intro 8 · standard 2 · advanced 2  
**Archetype reality:** 100% coding-problem (no technical-explanation / system-design / code-review)

### Knowledge — by category & question type

| Category | Sets | Notes |
|----------|-----:|-------|
| `algorithms.patterns` | **25** | ~54% of sets; ~61% of questions |
| `javascript.fundamentals` | 5 | Includes sole checkpoint `variables-concept-check` |
| `javascript.collections` | 5 | Mix of DS + interview-adjacent |
| `engineering.architecture` | 3 | Composition reviews |
| `javascript.control_flow` | 1 | |
| `javascript.advanced` | 1 | |
| `javascript.async` | 1 | |
| `dom.manipulation` | 1 | |
| `engineering.data` / `http` / `performance` / `testing` | 1 each | |
| `javascript.modern_es6` | **0** | Empty (coverage finding) |
| `engineering.practices` | **0** | Empty (coverage finding) |

**Question types:** multiple-choice 109 · true-false 73 · predict-output **8**  
**Modes:** practice 45 · checkpoint 1  
**AUTHORING archetypes:** effectively concept-assessment only; no comparison / scenario-analysis sets

### Skill coverage highlights

**Uncovered (0 hits):** `javascript.fetch_api` (baseline-allowed after MR05 mis-tag removal; real fetch deferred)

**Formerly uncovered, now covered (MR05):** `javascript.array_methods`

**Single-hit (Learn only):** `repositories`, `data_flow`, `failure_design`, `refactoring`, `plugin_host`, `query_strings`, `batch_updates`

**Interview-heavy / Learn-thin (examples):** `graphs` (I17/L0), `algorithms_dp` (15/0), `algorithms_dfs` (14/0), `binary_trees` (14/1), `algorithms_two_pointers` (11/1), `algorithms_bfs` (9/0), `algorithms_heaps` (7/0), …

**Learn-present / Interview-absent:** `promises`, `async_await`, `error_handling`, `defensive_coding`, `es6_destructuring`, …

---

## 2. Classification of the 31 coverage findings

All 31 are severity **`finding`** (non-blocking). None are regressions beyond `coverage-baseline.yaml`.

### A. Interview pattern gaps (28) — product debt, prioritized

| Priority | Pattern | Gap(s) | Why it matters |
|----------|---------|--------|----------------|
| P0 | `arrays-and-strings` | ≥3 medium (have 0), ≥1 hard (have 0) | Shelf is four Learn-level easies; pattern name is misleading |
| P0 | `sorting` | ≥2 medium (0), ≥1 hard (0) | Only 2 easies; one is really hashing (`is-anagram`) |
| P1 | `graphs` | ≥3 medium (2), ≥1 hard (0) | Core interview topic; only 2 mediums |
| P1 | `hash-maps` | ≥3 medium (2), ≥1 hard (0) | Bread-and-butter pattern incomplete |
| P1 | `linked-lists` | ≥3 medium (2), ≥1 hard (0) | Classic interview depth missing |
| P2 | `sliding-window` | ≥2 easy (1), ≥3 medium (2) | Hard present; intro/medium thin |
| P2 | `two-pointers` / `prefix-sums` / `stacks` / `topo` / `shortest-path` | medium shortfalls | Incremental fills |
| P2 | Many patterns | ≥1 hard (have 0) | `backtracking`, `greedy`, `design`, `intervals`, `binary-search`, `matrices`, `dfs`, … |

### B. Uncovered skill (1) — deferred real coverage

- `javascript.fetch_api` — was a false hit via `js-parse-api-json-050` (JSON.parse only). Mis-tag removed in MR05; baseline-allowed until a networked fetch exercise lands. `javascript.array_methods` cleared in MR05.

### C. Empty categories (2) — optional expansion signals

- `javascript.modern_es6` — no Projects or Knowledge
- `engineering.practices` — no Projects or Knowledge (Learn has `error_handling` / `defensive_coding` but category pillar coverage is empty)

---

## 3. Classification of the 546 lint warnings

`pnpm content:lint` is **style-only, exit 0**. Breakdown:

| Class | Count | Significance | Action |
|-------|------:|--------------|--------|
| `guidance normalized` | **266** | **Noise** — fires on every `guidance:` line | Ignore for quality; consider lint silence unless value ≠ lowercase |
| `tags normalized` | **134** | **Noise** — fires on every `tags:` line | Same |
| `unknown tag` | **146** | **Low–medium taxonomy hygiene** | Not educational defects; expand canonical tag list or strip non-canonical tags |
| `tag synonym` / unquoted `value` / unquoted `referenceSolution` | **0** | — | Clean this run |

**Unknown-tag themes (146):** ~94 one-off topical tokens (`push`, `stack`, `rest-spread`, …); ~22 language-concept; ~12 DOM/web; ~10 engineering; ~8 algorithm. Highest-value cleanup is allowlisting intentional pedagogy tags (`bugfix-scenario`, `confidence-builder`, `composition`) and deleting decorative tags — not a blocker for teaching quality.

**Pillar share of lint lines:** Learn ~400 · Interview ~123 · Projects ~23 · Knowledge ~0 (Knowledge files rarely use `guidance`/`tags` lines the linter scans).

**Bottom line:** Treat ~400 of 546 as **scanner chatter**. Do not use the 546 count as a curriculum quality KPI.

---

## 4. Pedagogical findings infrastructure status

| Concern | Gate result |
|---------|-------------|
| Structural | Pass |
| Pedagogical (`findingsForCatalog`) | **0 findings** |
| Coverage | 31 baseline findings |
| Behavioral fixtures | Skipped in this audit run (`--skip-behavioral`); CI still runs them |

**Blind spots relative to qualitative review** (rules do not fire today):

1. Hint L1/L2 that contain solution code but are not equal to full `referenceSolution` (`hint_leak` only checks L1 === reference).
2. Accepted fixtures that bypass the teaching objective (`indexOf` for binary search; `const` bug “fixed” by returning `limit`).
3. Single rejected fixture that encodes no misconception.
4. Archetype / guidance diversity (only 1 independent Learn challenge).
5. Cross-pillar near-duplicates (Learn ↔ Projects KV/HTTP/test; Learn ↔ Interview linear search).
6. Knowledge Interview-mirror quizzes.

---

## 5. Ranked educational deficiencies (with content IDs)

### P0 — Correctness of learning signal

1. **Projects are Learn drills with milestone chrome**  
   IDs: `js-project-tip-calculator`, `js-project-filtered-list`, `js-project-data-cache` (`js-project-cache-kv-001`), `js-project-http-toolkit`, `js-project-cart-*` receipt/add.  
   Fail the product bar in `docs/05-project-progression.md` (“combine skills into working software”).

2. **Fixture / check honesty failures**  
   - `js-const-vs-let-014` — accepted solution never uses `let` / loop fix  
   - `js-binary-search-056` — accepted `indexOf` bypasses binary search  
   - `js-array-push-immutable-016` — mutation not rejected  
   - DOM: `js-project-click-display-001`, `js-project-status-show-001` — `outputEquals` on logs only  
   - Interview: `js-interview-find-median-stream` accepts full-array sort  

3. **Guidance / evidence loop unfinished**  
   Only `js-transfer-variables-008` + Knowledge `variables-concept-check` implement guided → transfer → concept-check. No other section has transfer/assessment evidence roles.

### P1 — Progression, diversity, coverage shelves

4. **Interview `arrays-and-strings` is Learn content** — `js-interview-count-evens`, `js-interview-max-value`, `js-interview-find-index`, `js-interview-reverse-array` (0 medium/hard).

5. **Interview `sorting` shelf empty of real sorting depth** — `js-interview-is-anagram`, `js-interview-sorted-squares` only.

6. **Hint ladders collapse early** (Learn + Interview)  
   Learn: `js-compound-or-101`, `js-arrow-triple-099`, `js-promise-resolve-048`, `js-strict-equal-096`, `js-test-assert-080`, …  
   Interview: `js-interview-reverse-array`, `js-interview-path-exists`, `js-interview-clone-graph`, interval sort dumps, …

7. **Exercise monoculture vs AUTHORING.md**  
   Learn ~implementation-only; Interview 100% coding-problem; Knowledge ~MC/TF concept cards. Missing debugging / refactoring / prediction / completion / explanation / design / review / scenario forms.

8. **Knowledge over-mirrors Interview**  
   `heaps-median-stream-review`, `union-find-*-review`, `interview-*-review` cluster; `algorithms.patterns` = 25/46 sets.

9. **`javascript.array_methods` uncovered** — **resolved in MR05** (Learn map/filter/reduce + Knowledge concept-check + composition tags).

### P2 — Balance and polish

10. **Late-track progression errors** — `js-array-first-elem-001` in `modern-js-situational` — **resolved in MR05** (moved to collections).

11. **Skill mis-tags** — `js-parse-api-json-050` / `fetch_api` — **resolved in MR05**; `fetch_api` now baseline-uncovered until a real networked exercise.

12. **Cross-pillar clones** — `js-data-kv-089` ≈ `js-project-cache-kv-001`; `js-linear-search-055` ≈ `js-interview-find-index`; HTTP/test Learn ↔ Projects pairs.

13. **Hard scarcity + unset progression** — 10/115 hard; 103/115 missing `progression` metadata (hurts sequenced pattern learning UX).

14. **Instruction spoilers on landmark DP** — `js-interview-edit-distance`, `lis`, `longest-common-subsequence`, `decode-ways` print full models up front.

15. **Empty/thin non-algo Knowledge** — `javascript.modern_es6`, `engineering.practices` empty; fundamentals sets tiny (`javascript-fundamentals-review`, `variables-concept-check`).

---

## 6. Missing vs overrepresented subjects

### Missing / underrepresented

| Subject | Evidence |
|---------|----------|
| Array higher-order methods as taught skill | **Resolved MR05** — Learn + Knowledge sequence |
| Modern ES6 Knowledge/Projects | category empty |
| Engineering practices Knowledge/Projects | category empty |
| Learn bridges for graphs / DP / BFS / heaps / UF / backtracking | Interview+Knowledge only |
| True fetch / networked async | `fetch_api` baseline-uncovered after mis-tag removal; needs networked exercise |
| Transfer + concept-check sequences beyond Variables | 1 independent Learn challenge |
| Interview medium/hard for arrays-and-strings & sorting | coverage findings |
| Interview archetypes beyond coding-problem | 0 |
| Knowledge comparison / scenario / richer predict-output | 8 predict-output total |
| Product-shaped Projects (Todo, forms, dashboards per docs/05) | absent |

### Overrepresented

| Subject | Evidence |
|---------|----------|
| Algorithm Knowledge flashcards | 25/46 sets |
| DP + binary-trees Interview volume | 25/115 (~22%) |
| Software-composition micro-APIs in Learn | 21 challenges / 3 sections |
| `javascript.functions` tagging + complete-the-function form | ~monoculture across Learn |
| `functionExists`/`functionReturns` checks | Dominate all coding pillars |
| Interview-mirror Knowledge IDs (`interview-*-review`) | Multiple sets |

---

## 7. Strong vs weak examples

### Strong (keep / extend)

| ID | Why |
|----|-----|
| `js-print-text-001` … early `getting-started` | Tiny outcomes, graduated hints, alternate accepted fixtures |
| `js-create-variable-004` + `js-transfer-variables-008` + `variables-concept-check` | Only complete guided → transfer → concept-check loop |
| `js-make-adder-039`, `js-closure-counter-040` | Real closure state pedagogy |
| `js-defensive-user-lookup-002` | Production TypeError scenario; multi-case checks |
| `js-project-click-counter-*` | Closest Project to a real multi-milestone DOM product |
| `js-project-task-store-001` | Store/subscribe closer to app composition |
| `js-interview-coin-change` | Clear DP framing; impossible-case checks; alternate accepted |
| `js-interview-letter-combinations` | Explicit backtracking pedagogy |
| `js-interview-clone-graph` | Deep-clone checks, not shallow adj dump |
| `js-interview-sorted-squares` | Dual strategy; sharp rejected fixture |
| `leetcode-core-patterns-review` | Tests pattern *ideas*, not problem-ID recipes |
| `functions-scope-check`, `async-promises-check`, `software-composition-review` | Non-algo Knowledge with real teaching value |

### Weak (remediate or replace)

| ID | Why |
|----|-----|
| `js-array-first-elem-001` | ~~End-of-track~~ **MR05:** moved to collections |
| `js-const-vs-let-014` | ~~Accepted bypass~~ **MR01:** closed-form removed; AST limitation remains |
| `js-binary-search-056` | ~~Accepts indexOf~~ **MR01:** endorsement removed; structure not enforceable |
| `js-parse-api-json-050` | ~~Wrong fetch tag~~ **MR05:** detagged; still JSON-only |
| `js-project-tip-total-001` | ~~One-function~~ **MR07:** tip calc now validate → breakdown → DOM receipt |
| `js-project-filter-active-001` / `labels-002` | ~~Learn twins~~ **MR07:** Search Interface + query + assemble pipeline |
| `js-interview-count-evens` / `max-value` / `find-index` / `reverse-array` | Mis-shelved Learn drills |
| `js-interview-find-median-stream` | ~~Full-sort accepted~~ **MR01:** removed; dual-half only; structure not enforceable |
| `heaps-median-stream-review`, `union-find-*-review`, `interview-*-review` | Interview recipe quizzes |
| `javascript-fundamentals-review` | Low mastery signal |

---

## 8. Pillar identities, Learn sequences, and Interview/LeetCode

### Pillar acceptance standards

| Pillar | Quality bar |
|--------|-------------|
| Learn | Complete skill sequences (intro → guided → applied → independent → Knowledge check). Diverse activity forms over time (implementation, debugging, refactoring, prediction). |
| Projects | Multi-stage deliverables that produce working software (forms, CRUD, state, loading/error). Distinct from Learn drills on the same topic. |
| Interview | Independent problem-solving **and** explanation. Includes a dedicated **LeetCode / patterns** subsection (coding drills) plus room for explanation, design, and review forms later. |
| Knowledge | Why it works — prediction, comparison, scenario, misconception ID — not Interview recipe recall. Breadth across JS, browser, async, practices, architecture, testing, HTTP, data. |

### Teaching-first hint ladder (all coding pillars; especially LeetCode)

Hints are a core teaching feature. The failure mode is not “revealing the answer” — it is revealing code **without** the reasoning that produces it. Ladders are cumulative; a beginner should be able to follow 1→4 and succeed.

| Level | Purpose | Content |
|------:|---------|---------|
| 1 | Understand | Problem meaning, constraints, underlying concept |
| 2 | Approach | Algorithm / strategy and relevant language features |
| 3 | Implement | Pseudocode, partial structure, practical guidance |
| 4 | Solution | Full working solution **with** brief explanation |

### Learn module sequence (illustrative long-term target)

Introduction → Guided practice → Applied practice → Independent challenge → Knowledge assessment. Variables (`js-create-variable-004` → `js-transfer-variables-008` → `variables-concept-check`) is the internal model to extend. Activity-type mix is a direction, not a hard quota.

### Interview structure direction

Keep Interview as the problem-solving pillar, but **separate LeetCode/pattern coding** as an explicit subsection (catalog UX / metadata in a later MR) so the rest of Interview can grow explanation and design without pretending every item is a timed coding test. Scoring remains incidental to teaching.

### Flagship Projects (before speculative runtime expansion)

Target deliverables (multi-stage): Tip Calculator (form/validation), Task Manager, Shopping Cart, Form Builder, API Dashboard, Data Cache (TTL/invalidation), Test Harness, Expense Tracker, Search Interface, Component System. **Verify existing DOM/worker evaluators before authoring larger apps** — do not expand the runtime speculatively.

---

## 9. Revised MR roadmap

| MR | Scope | Status |
|----|-------|--------|
| 01 | Repair fixture / assessment integrity defects | **Done** (see §12) |
| 02 | Repair premature solution disclosure → teaching hint ladders | **Done** (seed set; expand later) |
| 03 | Establish pillar-specific educational acceptance standards | **Done** ([`AUTHORING.md`](AUTHORING.md), docs/11) |
| 04 | Complete early Learn transfer + concept-check sequences | **Done** (see §13) |
| 05 | Array methods coverage + sequencing corrections | **Done** (see §14) |
| 06 | Debugging, refactoring, prediction exercises | **Done** (see §14) |
| 07 | Redesign existing Projects into working applications | **Done** (see §15) |
| 08 | Expand practical Projects | **Done** (see §16) |
| 09 | Interview categorization + difficulty + LeetCode subsection | **Done** (see §17) |
| 10 | Priority Interview coverage gaps | **Done** (see §18) |
| 11 | Rebalance Knowledge toward engineering subjects | **Done** (see §19) |
| 12 | Strengthen pedagogical quality gates | **Done** (see §20) |
| 13 | Full curriculum acceptance audit | **Done** (see §21) |

### Implementation constraints (all MRs)

- Preserve content IDs and recorded progress wherever possible; bump `revision` when objectives/checks change.
- Prefer YAML-only changes on established schemas/evaluators.
- Do not weaken tests; do not inflate coverage baselines; no new backend deps without approval.
- Run **behavioral** curriculum fixtures, not only structural/pedagogical gates.
- Where evaluators cannot enforce a learning objective, **document the limitation** — do not pretend it is solved.

---

## 10. Method & sources

| Source | Role |
|--------|------|
| `pnpm content:gate` (+ behavioral fixtures) | Structural / pedagogical / coverage / fixture execution |
| `pnpm content:lint` | Style warnings (mostly noise; see §3) |
| Catalog loader + qualitative review | Inventory and exemplars |
| Product direction (2026-12-12) | Pillar identities, teaching-first hints, Projects-before-Interview, MR table |

---

## 11. Next action after MR13

Continuous authoring: clear remaining Interview coverage baseline gaps (graphs/linked-lists/hash-maps/…); rewrite `teaching_hint_shape` warnings; optional Component System Project; explanation/system-design Interview tracks when ready.

---

## 12. MR01–MR02 execution report (2026-12-12)

### Corrected content IDs

| ID | Change |
|----|--------|
| `js-const-vs-let-014` | Removed closed-form accepted fixture; accepted = `let` while-loop; teaching hints; **limitation** below |
| `js-binary-search-056` | Removed `indexOf` accepted; accepted = recursive halving; added failing off-by-one reject; teaching hints; **limitation** below |
| `js-array-push-immutable-016` | `demoImmutableAdd` returns `{ result, original }`; push mutation **rejected by checks** |
| `js-project-click-display-001` | DOM harness `demoShowCount` re-reads `#count`; literal-without-node **rejected** |
| `js-project-status-show-001` | Same pattern for `#status` / `demoShowStatus` |
| `js-interview-find-median-stream-001` | Removed full-sort accepted; dual-half alternate kept; teaching hints; **limitation** below |
| Hint ladders (MR02 seed) | `js-compound-or-101`, `js-arrow-triple-099`, `js-promise-resolve-048`, `js-strict-equal-096`, `js-test-assert-080`, `js-interview-reverse-array`, `js-interview-path-exists`, `js-interview-clone-graph`, plus integrity IDs above |

### Newly rejected misconceptions (now fail checks)

- `js-array-push-immutable-016` — `mutates with push`
- `js-project-click-display-001` / `js-project-status-show-001` — `return literal without DOM node`
- `js-binary-search-056` — `off-by-one mid exclusive`
- `js-interview-find-median-stream-001` — `average of first and last only`

### Unresolved evaluator limitations (do not claim solved)

| Objective | Limitation |
|-----------|------------|
| Force `let`+loop on `js-const-vs-let-014` | Closed-form `return limit > 0 ? limit : 0` is **observationally equivalent** under `functionReturns`. Cannot list as rejected without failing the fixture gate. No AST/source-shape checks. |
| Forbid `indexOf` / linear search on `js-binary-search-056` | Correct indexes still pass return-value checks. Endorsement removed; runtime cannot reject. |
| Forbid single-buffer full sort on median stream | Same medians as dual-half design. Instruction + accepted fixtures no longer endorse it; checks cannot detect structure. |
| Native DOM assertions | No `elementExists` / `textContentEquals` check types. Worked around with demo harnesses that `getElementById` after render — still YAML-only, not a new evaluator. |

### Constraints honored

YAML-only; IDs preserved; revisions bumped where checks/starters changed; no baseline inflation; no evaluator/schema expansion.

---

## 13. MR03–MR04 execution report

### MR03 — acceptance standards

Documented in [`AUTHORING.md`](AUTHORING.md) and cross-linked from [`docs/11-challenge-authoring-standard.md`](11-challenge-authoring-standard.md): pillar bars, teaching-first hint ladder, Learn evidence-sequence rules, merge checklist (behavioral gate, no baseline inflation).

### MR04 — early evidence sequences

| Sequence | Guided | Transfer | Concept check |
|----------|--------|----------|---------------|
| `variables-v1` | `js-create-variable-004` (existing) | `js-transfer-variables-008` (existing) | `variables-concept-check` (existing) |
| `values-operators-v1` | `js-strict-equal-096` | `js-transfer-values-operators-110` | `values-operators-concept-check` |
| `functions-v1` | `js-define-greet-023` | `js-transfer-functions-111` | `functions-concept-check` |
| `conditionals-v1` | `js-else-branch-018` | `js-transfer-conditionals-112` | `conditionals-concept-check` |
| `collections-v1` | `js-array-index-027` | `js-transfer-collections-113` | `collections-concept-check` |
| `loops-v1` | `js-for-sum-034` | `js-transfer-loops-114` | `loops-concept-check` |

Independent transfers use teaching-first hint ladders. Skill sets match across guided / transfer / concept-check per `validate.ts`.

---

## 14. MR05–MR06 execution report

### MR05 — array methods + sequencing

| Change | Detail |
|--------|--------|
| Moved `js-array-first-elem-001` | Out of `modern-js-situational` into `collections-and-objects` (arrays intro) |
| New Learn challenges | `js-array-map-double-120`, `js-array-filter-evens-121`, `js-array-reduce-sum-122` + transfer in collections |
| Knowledge | `array-methods-concept-check` (`evidenceSequenceId: array-methods-v1`) |
| Composition tags | Existing map/filter/reduce Learn items tagged `javascript.array_methods` where appropriate |
| Mis-tag fix | `js-parse-api-json-050` no longer claims `javascript.fetch_api` |
| Baseline | Cleared `javascript.array_methods` from `uncoveredSkills`; listed `javascript.fetch_api` as known gap (honest after false coverage removed — not inflated volume) |

### MR06 — activity diversity (early Learn seed)

| ID | Form | Placement |
|----|------|-----------|
| `js-predict-output-hello-124` | output-prediction | `getting-started` |
| `js-debug-comparison-125` | debugging | `decisions` |
| `js-guard-clause-015` | refactoring (starter → guard) | `variables-and-functions` |

Teaching-first hint ladders on new items. YAML-only; IDs preserved for moved/retagged content; revisions bumped where objectives changed.

### Constraints / limitations

- No real `fetch` exercise yet — sandbox network allowlist required; documented in baseline notes.
- Activity-form diversity is a seed in early Learn only; broader catalog rebalance remains later MRs.

---

## 15. MR07 execution report — Projects redesign

Redesigned thin Projects into multi-stage product slices (IDs preserved; revisions bumped).

| Project | Before | After |
|---------|--------|-------|
| `js-project-tip-calculator` | 1 worker milestone (`calculateTotal`) | 4 stages: total → validate inputs → tip breakdown → DOM `#tip-receipt` |
| `js-project-filtered-list` | 2 Learn-like filters | Retitled **Search Interface**; active → query → labels → assemble pipeline |
| `js-project-data-cache` | KV + memo + select | Added injectable-clock **TTL cache** (`js-project-cache-ttl-004`) |

### Constraints

YAML-only; behavioral fixtures green; no evaluator expansion. TTL uses injected `clock` (no real timers). DOM receipt uses demo harness re-read pattern from click-counter.

### Still thin / deferred

Cart add/receipt depth, Component System as a new module. Task Board / Test Harness / Click Counter already closer to the product bar.

---

## 16. MR08 execution report — practical Projects expansion

| Project | Change |
|---------|--------|
| `js-project-form-builder` | **New** (`engineering.practices`): email validate → multi-field errors → DOM feedback upsert |
| `js-project-expense-tracker` | **New** (`engineering.data`): immutable add → category total → summary line |
| `js-project-http-toolkit` | Retitled **API Dashboard**; added `js-project-http-dashboard-004` loading/success/error view-model |

Baseline `categoryPillarCounts` updated for practices (1) and data (2). `engineering.practices` empty-category finding cleared; `javascript.modern_es6` remains. Gate: 30 non-blocking findings.

---

## 17. MR09 execution report — Interview categorization

| Change | Detail |
|--------|--------|
| Progression | Added `progression` to 103 Interview problems missing it (`easy`→`intro`, `medium`→`standard`, `hard`→`advanced`); bumped problem `revision` |
| Track | Schema + OpenAPI + projection: optional `track`, default `leetcode-patterns` |
| Catalog UX | Interview nav labeled **LeetCode patterns**; rows show `difficulty · progression`; subsection note for future explanation/design |
| Authoring | AUTHORING Interview bar updated; arrays-and-strings coverage note flags Learn-level easies for MR10 |

Explanation / system-design tracks remain empty shelves by design.

---

## 18. MR10 execution report — Interview P0 coverage

| Pattern | Added |
|---------|-------|
| `arrays-and-strings` | Medium: `rotate-array`, `merge-sorted-arrays`, `longest-common-prefix`; Hard: `first-missing-positive` |
| `sorting` | Medium: `sort-colors`, `kth-smallest-sort`, `can-attend-meetings`; Hard: `largest-number` |

Baseline `allowedInterviewGaps` entries for arrays-and-strings and sorting removed after targets met. Teaching-first hint ladders on all new items. Gate findings dropped (arrays/sorting P0 cleared).

---

## 19. MR11 execution report — Knowledge engineering rebalance

| Quiz | Category | Forms |
|------|----------|-------|
| `engineering-practices-review` | `engineering.practices` | MC, T/F, choose-better, scenario |
| `modern-es6-scenarios` | `javascript.modern_es6` | predict-output, MC, T/F, choose-better |
| `http-status-comparison` | `engineering.http` | matching, MC, choose-better, T/F |

Empty-category findings for `engineering.practices` and `javascript.modern_es6` cleared. Interview-recipe Knowledge sets left in place (IDs/progress preserved); new engineering sets dilute the algo-only mix instead of deleting shelves.

---

## 20. MR12 execution report — pedagogical gate hardening

| Rule | Severity | Effect |
|------|----------|--------|
| `missing_progression` | error | Interview problems must author `progression` |
| `thin_project` | error | Projects must have ≥2 milestones |
| `teaching_hint_shape` | warning | Levels 1–2 must not be bare code dumps |

Live catalog stays gate-green (no new errors). Warnings surface remaining early-hint dumps for follow-up rewrites. Tests cover missing progression, bare L1 dump, and thin project injection.

---

## 21. MR13 — curriculum acceptance audit

### Acceptance checklist

| Criterion | Status |
|-----------|--------|
| `pnpm content:gate` green (behavioral included) | Pass — 35 non-blocking (25 coverage + 10 pedagogical warnings) |
| `pnpm test:architecture` | Pass |
| Assessment integrity seed (MR01) + teaching hints (MR02) | Done |
| Pillar standards + early Learn evidence sequences (MR03–04) | Done |
| Array methods + activity diversity (MR05–06) | Done |
| Projects redesign + expansion (MR07–08) | Done |
| Interview track/progression + P0 shelves (MR09–10) | Done |
| Knowledge engineering breadth (MR11) | Done |
| Pedagogical gate hardening (MR12) | Done |
| Content IDs preserved; no casual baseline inflation | Honored (`fetch_api` deliberate; arrays/sorting allowances removed when filled) |

### Still open (non-blocking)

- Interview pattern gaps still in `coverage-baseline.yaml` (graphs, linked-lists, hash-maps, sliding-window, …)
- `javascript.fetch_api` uncovered until a networked exercise is approved
- ~10 `teaching_hint_shape` warnings on legacy early hints
- Explanation / system-design Interview tracks unused
- Component System flagship Project not authored

### Verdict

**Accept the remediation roadmap as complete for this phase.** The catalog meets the teaching-first / Projects-elevated / LeetCode-subsection product stance with measurable inventory and gate improvements. Further work is ordinary curriculum expansion, not another integrity crisis.
