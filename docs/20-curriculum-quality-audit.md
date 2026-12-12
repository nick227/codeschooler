# 20 — Curriculum Quality Audit (2026-12-12)

Read-only audit of live YAML under `content/` using `pnpm content:gate`, `pnpm content:lint`, shared pedagogical findings (`packages/learning-engine/src/pedagogicalFindings.ts`), coverage gate (`gateCoverage.ts` + `coverage-baseline.yaml`), catalog inventory, and qualitative review of authored items across Learn / Projects / Interview / Knowledge.

**No content, schemas, evaluators, services, or UI were modified.**

---

## Executive verdict

The catalog is **structurally and pedagogically gate-green** (0 structural/pedagogical errors; 31 coverage items are all known baseline findings). Educational quality is uneven:

| Pillar | Scale | Educational shape | Main risk |
|--------|------:|-------------------|-----------|
| Learn | 128 challenges / 21 sections | Strong beginner spine; mostly complete-the-function drills | Almost no transfer/assessment; late-track noise; thin fixtures |
| Projects | 9 projects / 23 milestones | Mostly Learn-style helpers with milestone wrappers | Not product capstones; clones Learn topics |
| Interview | 115 problems / 23 patterns | Solid LeetCode coding catalog; DP/trees dense | Thin shelves; Learn-level easies; early hint leaks |
| Knowledge | 46 sets / 190 questions | Algorithm flashcards dominate | Underpowered fundamentals; Interview-mirror quizzes |

Automated pedagogy does **not** catch the highest-value educational defects (early full-answer hints that are not byte-identical to `referenceSolution`, single weak rejected fixtures, objective-bypassing accepted fixtures, archetype monoculture).

---

## 1. Complete curriculum inventory

### Totals (live catalog)

| Asset | Count |
|-------|------:|
| Skills | 80 |
| Categories | 14 |
| Learn tracks | 1 (`javascript-fundamentals`) |
| Learn sections | 21 |
| Learn lessons | 104 |
| Learn challenges | 128 |
| Projects | 9 |
| Project milestones / challenges | 23 |
| Interview problems | 115 |
| Knowledge quiz sets | 46 |
| Knowledge questions | 190 |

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
| `js-project-tip-calculator` | Tip Calculator | `javascript.fundamentals` | 1 | variables, numbers, arithmetic, functions |
| `js-project-click-counter` | Click Counter | `dom.manipulation` | 3 | DOM selection/events, functions, arithmetic |
| `js-project-status-panel` | Status Panel | `dom.manipulation` | 2 | DOM selection/events, functions, strings |
| `js-project-filtered-list` | Filtered List | `javascript.collections` | 2 | arrays, objects, functions, strings, conditionals |
| `js-project-task-board` | Task Board | `engineering.architecture` | 3 | state_management, arrays, objects, closures, … |
| `js-project-shopping-cart` | Shopping Cart | `engineering.architecture` | 3 | service_layers, dependency_direction, arrays, … |
| `js-project-http-toolkit` | HTTP Toolkit | `engineering.http` | 3 | http_methods/status, rest_routing, … |
| `js-project-data-cache` | Data Cache | `engineering.data` | 3 | key_value_stores, memoization, sql_select_basics, … |
| `js-project-test-harness` | Mini Test Harness | `engineering.testing` | 3 | assertions, mocks, test_seams, … |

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

**Uncovered (0 hits):** `javascript.array_methods` (baseline-allowed)

**Single-hit (Learn only):** `fetch_api`, `repositories`, `data_flow`, `failure_design`, `refactoring`, `plugin_host`, `query_strings`, `batch_updates`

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

### B. Uncovered skill (1) — tagging / teaching debt

- `javascript.array_methods` — **never referenced**, yet map/filter/reduce appear in fixtures and composition solutions. Fix is author dedicated Learn (+ Knowledge) items and tag existing work; not invent a new skill.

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

9. **`javascript.array_methods` uncovered** despite heavy map/filter/reduce in composition fixtures; skill mastery cannot track the concept.

### P2 — Balance and polish

10. **Late-track progression errors** — `js-array-first-elem-001` (level 1 array index) lives in final section `modern-js-situational`.

11. **Skill mis-tags** — `js-parse-api-json-050` tagged `javascript.fetch_api` but only teaches `JSON.parse`.

12. **Cross-pillar clones** — `js-data-kv-089` ≈ `js-project-cache-kv-001`; `js-linear-search-055` ≈ `js-interview-find-index`; HTTP/test Learn ↔ Projects pairs.

13. **Hard scarcity + unset progression** — 10/115 hard; 103/115 missing `progression` metadata (hurts sequenced pattern learning UX).

14. **Instruction spoilers on landmark DP** — `js-interview-edit-distance`, `lis`, `longest-common-subsequence`, `decode-ways` print full models up front.

15. **Empty/thin non-algo Knowledge** — `javascript.modern_es6`, `engineering.practices` empty; fundamentals sets tiny (`javascript-fundamentals-review`, `variables-concept-check`).

---

## 6. Missing vs overrepresented subjects

### Missing / underrepresented

| Subject | Evidence |
|---------|----------|
| Array higher-order methods as taught skill | `javascript.array_methods` total 0 |
| Modern ES6 Knowledge/Projects | category empty |
| Engineering practices Knowledge/Projects | category empty |
| Learn bridges for graphs / DP / BFS / heaps / UF / backtracking | Interview+Knowledge only |
| True fetch / networked async | `fetch_api` hit count 1; mis-tagged JSON parse |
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
| `js-array-first-elem-001` | End-of-track level-1 indexing |
| `js-const-vs-let-014` | Accepted fixture bypasses lesson |
| `js-binary-search-056` | Accepts `indexOf` |
| `js-parse-api-json-050` | Wrong skill tag; no fetch |
| `js-project-tip-total-001` | One-function “project” |
| `js-project-filter-active-001` / `labels-002` | Indistinguishable from mid Learn |
| `js-interview-count-evens` / `max-value` / `find-index` / `reverse-array` | Mis-shelved Learn drills |
| `js-interview-find-median-stream` | Soft accepted (full sort); design not enforced |
| `heaps-median-stream-review`, `union-find-*-review`, `interview-*-review` | Interview recipe quizzes |
| `javascript-fundamentals-review` | Low mastery signal |

---

## 8. Prioritized remediation roadmap

### Phase 0 — Signal integrity (1–2 weeks of authoring)

1. Fix dishonest fixtures/checks: `js-const-vs-let-014`, `js-binary-search-056`, `js-array-push-immutable-016`, DOM log-only Projects, `js-interview-find-median-stream`.
2. Re-ladder early-answer hints for the named Learn/Interview IDs (move code to L3/L4; keep L1 conceptual).
3. Add ≥1 rejected misconception fixture to the worst single-reject Interview easies (always-false / always-`-1` class).

*Gate impact:* still green; optional future pedagogy rules for “L2 contains function/return” and “accepted must exercise skill constraint.”

### Phase 1 — Finish the Variables pattern everywhere (2–4 weeks)

4. For each early Learn section through `loops-and-iteration`, add one **independent transfer** + one Knowledge **concept-check** (mirror Variables evidence sequence).
5. Author Learn `javascript.array_methods` lesson cluster; tag existing composition items that already use map/filter/reduce; clear baseline uncovered skill.
6. Relocate or rewrite `js-array-first-elem-001`; repair `js-parse-api-json-050` skill tag; add a real fetch exercise.

### Phase 2 — Projects become products (3–5 weeks)

7. Redesign tip / filtered-list / HTTP / cache Projects into multi-surface apps (UI + state + at least one non-`functionReturns` check type), per `docs/05`.
8. Keep `click-counter` / `task-board` as templates; deepen DOM contracts beyond `console.log`.
9. Add one Project each for `javascript.async` and `engineering.practices` (or deliberately retire empty categories from coverage expectations).

### Phase 3 — Interview shelf repair (ongoing batches)

10. **Replace or promote** arrays-and-strings easies; add ≥3 medium + 1 hard (closes 2 baseline gaps).
11. Add real sorting mediums/hard (merge intervals already exists elsewhere — add sort-strategy problems that are not hashing).
12. Fill graphs medium/hard; then batch remaining hard gaps (greedy, design, intervals, …).
13. Set `progression: intro|standard|advanced` on all Interview problems; keep hard out of intro (already enforced).

### Phase 4 — Rebalance Knowledge (parallel with Phase 3)

14. Cap new `algorithms.patterns` sets; convert Interview-mirror quizzes into pattern-concept or distractor-rich items like `leetcode-core-patterns-review`.
15. Grow fundamentals / modern_es6 / practices / async / DOM Knowledge; raise `predict-output` and add comparison/scenario archetypes.
16. Prefer cross-links to Learn skills over Interview problem IDs in quiz stems.

### Phase 5 — Tooling (optional, after content batches)

17. Extend pedagogical findings: early hint-code detection; accepted-fixture skill constraints; minimum rejected diversity; archetype presence warnings.
18. Quiet `content:lint` guidance/tags “normalized” spam so unknown-tag signal is visible.
19. Do **not** inflate coverage baseline; close gaps with content.

---

## 9. Recommendations for depth and diversity

1. **Orthogonal pillars, not cloned catalogs** — Learn teaches the move; Interview stresses it under interview constraints; Knowledge checks the mental model; Projects compose skills into an artifact. Kill Learn↔Projects function clones.
2. **Honor AUTHORING archetypes with quotas** — e.g. per Learn section ≥1 non-implementation form; Interview backlog for explanation/design/review; Knowledge ≥20% predict-output/comparison/scenario.
3. **Bridge skills before Interview depth** — short Learn intros for DP/BFS/graphs/heaps before learners only meet them in timed problems.
4. **Fixture policy** — ≥2 rejected misconception fixtures for guided/interview; accepted fixtures must fail if they bypass the taught method when the method is the objective.
5. **Hint policy** — L1 concept, L2 strategy, L3 scaffold, L4 solution; ban solution-shaped L1/L2 even if not equal to reference.
6. **Coverage strategy** — prioritize arrays-and-strings + sorting + graphs over more DP mediums (DP already deepen-only).
7. **Evidence sequences** — treat Variables as the gold template; replicate for conditionals, arrays, functions, async.
8. **Practical relevance** — DOM Projects should assert DOM state; async should touch fetch or a fake network seam; HTTP Project should not be only string classifiers if the skill is “web.”

---

## 10. Method & sources

| Source | Role |
|--------|------|
| `pnpm content:gate -- --json --skip-behavioral` | 31 coverage findings; 0 pedagogical/structural errors |
| `pnpm content:lint` | 546 warnings classified |
| `packages/learning-engine` catalog loader + `findingsForCatalog` / `runCoverageGate` | Inventory + skill matrix |
| `content/coverage-targets.yaml`, `coverage-baseline.yaml`, `skills.yaml`, `categories.yaml` | Targets and allowlists |
| `docs/AUTHORING.md`, `docs/04`–`07`, `docs/11`, `docs/18` | Intended educational bar |
| Qualitative sampling of Learn sections, all 9 Projects, 12+ Interview, 10+ Knowledge | Strong/weak exemplars |

**Artifact:** this document. Raw inventory dump used during the audit: `/tmp/curriculum-inventory.json` (ephemeral).

---

## 11. Suggested next action (when leaving read-only)

Start **Phase 0** fixture/hint integrity on the named IDs — highest educational ROI, lowest schema risk, no baseline churn — then Phase 1 evidence sequences + `array_methods` so the coverage gate can drop its only uncovered-skill allowance deliberately.
