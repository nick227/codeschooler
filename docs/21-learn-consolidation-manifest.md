# 21 — Learn Consolidation Manifest

**Status:** Implemented (MR0–MR5) — verify remote CI after push  

**Date:** 2026-12-12  
**Scope:** Phase 1 only (centralize coding challenges in Learn; clear Interview for V2).  
**Out of scope:** Projects multi-file V2, Interview mock-interview V2.

### Approved refinements

- Expose **individual** LeetCode challenges in the Learn catalog (pattern-as-lesson remains internal only).
- Compact **pattern** and **difficulty** filters; no forced sequential unlock.
- Place `leetcode-challenges` immediately after `algorithms-and-problem-solving`.
- Redirect legacy `/interview/*` URLs **with each migration batch**.
- Retarget pattern coverage to relocated Learn content (do not drop requirements).
- Retain Interview schema temporarily; no empty/placeholder lessons in live curriculum.

---

## CI status (pre-implementation)

Latest `main` CI (`start improving content`, run `49018638158`) **failed** on `content:gate`:

- Behavioral fixture: `js-project-form-feedback-003` accepted fixture `"always recreate after clear"` expected pass, got fail.
- Coverage gaps remain non-blocking baseline findings (Interview pattern shelves).

**Gate before migration MRs:** fix the form-feedback fixture (or quarantine with an authored limitation) so consolidation does not land on a red baseline.

---

## Current inventory

| Surface | Count | Organization |
|---------|------:|--------------|
| Learn modules (sections) | **21** | Flat left-rail on track `javascript-fundamentals` |
| Learn challenges | **139** | Nested in section → lesson → challenge YAML |
| Interview problems | **123** | One file each under `content/javascript/interview/` |
| Interview patterns | **23** | Catalog left-rail today |
| Projects | **11** / **36** milestones | Category left-rail |
| Knowledge quiz sets | **55** | Unchanged this phase |

All Interview challenge IDs follow `{problemId}-001`. Progress / drafts / XP key on **challenge id**, not problem wrapper id. Workspace URLs today: `/interview/:challengeId`.

### Existing Learn modules (preserve order)

| # | Section ID | Challenges | Role |
|--:|------------|----------:|------|
| 1 | `getting-started` | 8 | Absolute beginner |
| 2 | `values-and-operators` | 9 | Types / operators |
| 3 | `variables-and-functions` | 9 | Functions |
| 4 | `decisions` | 11 | Branching + transfer |
| 5 | `collections-and-objects` | 15 | Arrays / objects / methods |
| 6 | `loops-and-iteration` | 8 | Loops |
| 7 | `scope-and-closures` | 6 | Closures |
| 8 | `errors-and-debugging` | 6 | Errors |
| 9 | `dom-and-browser` | 6 | DOM |
| 10 | `async-and-apis` | 7 | Promises / async |
| 11 | `data-structures` | 8 | Map/Set/stack/queue/list/tree intros |
| 12 | `algorithms-and-problem-solving` | 8 | Search / window / recursion intros |
| 13–16 | `software-design` + composition I–III | 21 | Architecture micro-APIs |
| 17 | `testing-fundamentals` | 4 | Assert / mock / seam |
| 18 | `web-and-http` | 4 | HTTP helpers |
| 19 | `databases-and-data` | 4 | Normalize / KV / select / join |
| 20 | `performance-and-complexity` | 4 | Complexity / memo / batch |
| 21 | `modern-js-situational` | 1 | Situational bugfix |

**Catalog UX constraint:** Learn lists **lessons** (not individual challenges) and opens `lessons[i].challenges[0]`. Multi-challenge lessons are advanced via Next within the module. Packing migrated LeetCode content as **one lesson per algorithm pattern** matches this UX without a new category hierarchy.

---

## Product decisions (locked for Phase 1)

1. **No new category / nested nav layer** in Learn. Flat module list stays.
2. **One predetermined new module:** `leetcode-challenges` (display: **LeetCode Challenges**).
3. **Prefer existing modules** for mis-shelved fundamentals and near-duplicate teaching drills.
4. **Do not** turn each Interview pattern into its own Learn module.
5. **Preserve** published challenge IDs (`js-interview-*-001`), revisions, fixtures, hints, skills.
6. **After relocation:** empty Interview coding catalog; leave a minimal interim Interview route (no placeholder question bank, no V2 UI build).
7. **No Projects V2 / Interview V2 implementation** in this phase.

---

## Proposed final Learn module inventory

| # | Module | Delta | Notes |
|--:|--------|------:|-------|
| 1–21 | Existing 21 modules | +14 migrated challenges (see §A) | Strengthen progression; no hierarchy change |
| **22** | **`leetcode-challenges`** | **+109** challenges | Pattern = lesson; filter via lesson list + optional difficulty tags |

**Proposed track append order:** keep current 1–21, append `leetcode-challenges` as module 22 (practice shelf after teaching modules).

**No additional modules proposed in Phase 1.** Graph / heap / DP / design content lives as **lessons inside** `leetcode-challenges`, not as new left-rail modules. Revisit module splits only if lesson count inside LeetCode becomes unusable in QA.

**Projected Learn totals:** 22 modules · ~260 challenges.

---

## Migration strategy

### A. Into existing Learn modules (14)

These are audit-confirmed Learn drills, near-duplicates of existing teaching, or language/DS warmups that belong in curriculum order — **not** the LeetCode practice shelf.

| Challenge ID | Title | Destination module | Lesson placement | Disposition |
|--------------|-------|--------------------|------------------|-------------|
| `js-interview-count-evens-001` | Count Even Numbers | `loops-and-iteration` | New or extend counting lesson | **Migrate** |
| `js-interview-max-value-001` | Maximum Value | `loops-and-iteration` | Accumulators | **Migrate** |
| `js-interview-find-index-001` | Find the Target Index | `algorithms-and-problem-solving` | After Linear Search | **Migrate** as independent transfer of linear scan; keep `js-linear-search-055` as guided |
| `js-interview-reverse-array-001` | Reverse an Array | `collections-and-objects` | Array transforms | **Migrate** |
| `js-interview-running-sum-001` | Running Sum | `algorithms-and-problem-solving` | New “Prefix sums” intro lesson | **Migrate** (teaching intro; product-except-self stays LeetCode) |
| `js-interview-contains-duplicate-001` | Contains Duplicate | `data-structures` | After Set unique | **Migrate** |
| `js-interview-char-frequency-001` | Character Frequency | `data-structures` | After Map count | **Migrate** |
| `js-interview-move-zeros-001` | Move Zeros | `collections-and-objects` | In-place / two-index array work | **Migrate** |
| `js-interview-sorted-squares-001` | Sorted Squares | `collections-and-objects` | Array transform | **Migrate** |
| `js-interview-transpose-matrix-001` | Transpose Matrix | `loops-and-iteration` | Nested loops | **Migrate** |
| `js-interview-is-anagram-001` | Valid Anagram | `collections-and-objects` | Frequency / sort comparison | **Migrate** |
| `js-interview-valid-parentheses-001` | Valid Parentheses | `data-structures` | Stack application | **Migrate** |
| `js-interview-reverse-linked-list-001` | Reverse Linked List | `data-structures` | Linked list lesson | **Migrate** (teaching depth) |
| `js-interview-linked-list-cycle-001` | Linked List Cycle | `data-structures` | Linked list lesson | **Migrate** |

**Explicitly not moved into fundamentals** (remain LeetCode even if Easy): Two Sum, Valid Palindrome (string), Binary Search (Interview copy), Climbing Stairs, Invert Tree, Same Tree, Meeting Rooms, letter-combinations, last-stone-weight, topo intro, path-exists, shortest-path-length, min-depth, max-window-sum, range-sum, merge-two-lists, palindrome-list, tree path/depth classics, etc. Those are recognizable interview/LeetCode practice, not JS language teaching.

### B. Into `leetcode-challenges` (109)

Pack as **23 lessons = 23 patterns**, ordered by a sensible teaching path (arrays → pointers → hashing → windows → stacks → intervals → sorting → linked-list remaining → trees → heaps → graphs family → DP → backtracking → greedy → design → matrices → prefix remaining).

Within each lesson: order by `progression` then `difficulty` (`intro` → `standard` → `advanced`; easy → medium → hard).

Preserve on each challenge (via tags and/or optional Learn-safe metadata — prefer **tags** to avoid schema churn):

- `pattern:<slug>`
- `difficulty:<easy|medium|hard>`
- `progression:<intro|standard|advanced>`
- Existing skill IDs and hint ladders

| Pattern (lesson id) | Count | All problem IDs (wrapper → challenge `-001`) |
|---------------------|------:|-----------------------------------------------|
| `arrays-and-strings` | 4 | `longest-common-prefix`, `merge-sorted-arrays`, `rotate-array`, `first-missing-positive` |
| `two-pointers` | 5 | `two-sum-sorted`, `valid-palindrome`, `container-water`, `three-sum`, `trapping-rain-water` |
| `hash-maps` | 3 | `two-sum-hash`, `group-anagrams`, `longest-consecutive` |
| `sliding-window` | 5 | `max-window-sum`, `longest-unique`, `character-replacement`, `min-window-substring`, `sliding-window-max` |
| `stacks` | 2 | `daily-temperatures`, `next-greater` |
| `prefix-sums` | 3 | `range-sum`, `product-except-self`, `subarray-sum-k` |
| `binary-search` | 4 | `binary-search`, `find-min-rotated`, `search-rotated`, `search-2d-matrix` |
| `sorting` | 4 | `can-attend-meetings`, `kth-smallest-sort`, `sort-colors`, `largest-number` |
| `intervals` | 5 | `meeting-rooms`, `merge-intervals`, `insert-interval`, `meeting-rooms-ii`, `non-overlapping-intervals` |
| `linked-lists` | 4 | `merge-two-lists`, `palindrome-list`, `remove-nth-from-end`, `copy-random-list` |
| `binary-trees` | 12 | `invert-tree`, `same-tree`, `max-depth`, `path-sum`, `subtree-of-another`, `is-bst`, `lowest-common-ancestor`, `kth-smallest-bst`, `tree-diameter`, `build-tree`, `max-path-sum`, `serialize-tree` |
| `heaps` | 5 | `last-stone-weight`, `kth-largest`, `top-k-frequent`, `k-closest`, `find-median-stream` |
| `bfs` | 5 | `min-depth`, `level-order`, `rotting-oranges`, `01-matrix`, `word-ladder` |
| `dfs` | 3 | `num-islands`, `connected-components`, `surrounded-regions` |
| `graphs` | 2 | `clone-graph`, `pacific-atlantic` |
| `union-find` | 5 | `path-exists`, `number-of-provinces`, `graph-valid-tree`, `redundant-connection`, `swim-in-water` |
| `topological-sort` | 4 | `topo-sort`, `course-schedule`, `course-schedule-ii`, `alien-dictionary` |
| `shortest-path` | 3 | `shortest-path-length`, `network-delay`, `cheapest-flights` |
| `dynamic-programming` | 13 | `climb-stairs`, `min-cost-climbing`, `max-subarray`, `house-robber`, `house-robber-ii`, `coin-change`, `unique-paths`, `decode-ways`, `word-break`, `lis`, `longest-common-subsequence`, `max-product-subarray`, `edit-distance` |
| `backtracking` | 6 | `letter-combinations`, `subsets`, `permutations`, `combination-sum`, `generate-parentheses`, `word-search` |
| `greedy` | 5 | `max-profit`, `jump-game`, `jump-game-ii`, `gas-station`, `task-scheduler` |
| `design` | 4 | `min-stack`, `lru-cache`, `implement-trie`, `time-based-kv` |
| `matrices` | 3 | `rotate-image`, `set-matrix-zeroes`, `spiral-matrix` |

Prefix all IDs with `js-interview-` / challenge `…-001` as today.

### C. Duplicates / overlaps (do not auto-delete)

| Learn (keep) | Interview | Action |
|--------------|-----------|--------|
| `js-linear-search-055` | `js-interview-find-index-001` | Keep both: guided vs independent transfer in algorithms module |
| `js-binary-search-056` | `js-interview-binary-search-001` | Keep both: Learn guided teaching; Interview copy → LeetCode `binary-search` lesson as independent practice |
| `js-sliding-window-sum-057` | `js-interview-max-window-sum-001` | Keep both: Learn guided; Interview → LeetCode |
| `js-two-pointers-palindrome-123` | `js-interview-valid-palindrome-001` | Different problem (array vs string). Keep both; no merge |
| `js-map-count-051` / `js-set-unique-052` | `char-frequency` / `contains-duplicate` | Related skills; migrating Interview into `data-structures` as applied follow-ons, not replacements |
| `js-stack-reverse-053` | `valid-parentheses` | Related stack skill; migrate parentheses as applied stack lesson |

**Retire candidates (flag only — do not delete in first MR):** none mandatory. Prefer coexistence with different `guidance` (`guided` vs `independent`) over deletion until completion analytics show double-counting pain.

### D. Projects candidates (Phase 2 backlog — do not migrate now)

No Interview problem is multi-file. None move to Projects in Phase 1.

**Future Project inspiration only** (single-function today → multi-surface later):

- `lru-cache`, `time-based-kv`, `implement-trie` — stateful modules / APIs  
- `task-scheduler` / interval family — planning UIs  
- Existing thin Projects (`tip-calculator`, `status-panel`, `click-counter`) remain Phase 2 identity work, not Interview migration

### E. Additional modules considered and rejected (Phase 1)

| Idea | Decision |
|------|----------|
| One Learn module per pattern (23) | **Reject** — explodes left rail; user forbade pattern→module |
| Separate Graphs / DP / Heaps modules | **Reject for now** — lessons inside LeetCode suffice |
| “Interview warmups” module | **Reject** — warmups go into existing fundamentals modules |
| Nested “Algorithms” category above modules | **Reject** — no new hierarchy |

---

## Architecture / compatibility notes

### Content shape

Interview files are wrappers (`InterviewProblemSchema`: pattern, difficulty, progression, nested `challenge`). Learn stores challenges inside `Section.lessons[]`.

**Recommended mechanical approach:**

1. Convert selected Interview challenges into Learn section YAML lessons (existing modules + new `leetcode-challenges.yaml`).
2. Carry wrapper metadata into challenge `tags` (and keep summaries in lesson `summary` where useful).
3. Stop loading migrated files from `content/javascript/interview/` (delete or move to `content/drafts/` only after catalog + redirects green).
4. Update coverage gate: pattern targets either move to Learn-tag aggregation or freeze/retire Interview coverage checks once Interview catalog is empty.

Avoid inventing a parallel content source. Prefer tags over ChallengeSchema fields unless a tiny optional schema extension is required for filters.

### ID / URL / progress safeguards

| Concern | Plan |
|---------|------|
| Challenge IDs | Never rename `js-interview-*-001` |
| Progress / drafts / XP | Continue keying on challenge id — pillar move does not reset history |
| `/interview/:challengeId` | Add redirect → `/learn/javascript-fundamentals/leetcode-challenges/:challengeId` (or destination section) |
| `/interview/:itemId/complete` | Redirect to Learn module complete or drop after interim |
| Double-counting | Single catalog ownership: a challenge appears in Learn **or** Interview, never both |
| Run / Submit / Next | Reuse Learn workspace path; Next walks section challenge list |
| Coverage baseline | Rewrite or retire Interview-pattern coverage after move; do not inflate baseline to hide gaps |

### Catalog UX for LeetCode module

- Left rail: one module, **LeetCode Challenges**
- Right rail: ~23 pattern lessons (manageable vs 123 rows)
- Optional later (same MR or follow-up): difficulty chip filter within the module using tags — **not** a new nav layer
- Independent full-width Learning progress strip unchanged

### Interview interim (end of Phase 1)

- Remove algorithm catalog content from Interview mode projection
- Keep `/interview` route with a short “Interview practice is moving to Learn · Mock interviews coming soon” interim (copy only — no fake questions, no V2 meeting UI)
- Home / nav copy can stay “Interview” for Phase 3 brand continuity

---

## Challenge-by-challenge manifest (complete)

Legend: **E** = existing Learn module · **L** = `leetcode-challenges` · pattern lesson in parentheses for L.

### arrays-and-strings (8)

| ID | Diff | Prog | Dest |
|----|------|------|------|
| count-evens | easy | intro | **E** loops-and-iteration |
| max-value | easy | intro | **E** loops-and-iteration |
| find-index | easy | intro | **E** algorithms-and-problem-solving |
| reverse-array | easy | intro | **E** collections-and-objects |
| longest-common-prefix | medium | standard | **L** (arrays-and-strings) |
| merge-sorted-arrays | medium | standard | **L** (arrays-and-strings) |
| rotate-array | medium | standard | **L** (arrays-and-strings) |
| first-missing-positive | hard | advanced | **L** (arrays-and-strings) |

### two-pointers (6)

| ID | Diff | Prog | Dest |
|----|------|------|------|
| move-zeros | easy | standard | **E** collections-and-objects |
| two-sum-sorted | easy | standard | **L** (two-pointers) |
| valid-palindrome | easy | standard | **L** (two-pointers) |
| container-water | medium | standard | **L** (two-pointers) |
| three-sum | medium | standard | **L** (two-pointers) |
| trapping-rain-water | hard | advanced | **L** (two-pointers) |

### hash-maps (5)

| ID | Diff | Prog | Dest |
|----|------|------|------|
| contains-duplicate | easy | intro | **E** data-structures |
| char-frequency | easy | standard | **E** data-structures |
| two-sum-hash | easy | standard | **L** (hash-maps) |
| group-anagrams | medium | standard | **L** (hash-maps) |
| longest-consecutive | medium | standard | **L** (hash-maps) |

### sliding-window (5)

| ID | Diff | Prog | Dest |
|----|------|------|------|
| max-window-sum | easy | standard | **L** (sliding-window) |
| longest-unique | medium | standard | **L** (sliding-window) |
| character-replacement | medium | standard | **L** (sliding-window) |
| min-window-substring | hard | advanced | **L** (sliding-window) |
| sliding-window-max | hard | advanced | **L** (sliding-window) |

### stacks (3)

| ID | Diff | Prog | Dest |
|----|------|------|------|
| valid-parentheses | easy | standard | **E** data-structures |
| daily-temperatures | medium | standard | **L** (stacks) |
| next-greater | medium | standard | **L** (stacks) |

### prefix-sums (4)

| ID | Diff | Prog | Dest |
|----|------|------|------|
| running-sum | easy | intro | **E** algorithms-and-problem-solving |
| range-sum | easy | standard | **L** (prefix-sums) |
| product-except-self | medium | standard | **L** (prefix-sums) |
| subarray-sum-k | medium | standard | **L** (prefix-sums) |

### binary-search (4)

| ID | Diff | Prog | Dest |
|----|------|------|------|
| binary-search | easy | standard | **L** (binary-search) |
| find-min-rotated | medium | standard | **L** (binary-search) |
| search-rotated | medium | standard | **L** (binary-search) |
| search-2d-matrix | medium | standard | **L** (binary-search) |

### sorting (6)

| ID | Diff | Prog | Dest |
|----|------|------|------|
| is-anagram | easy | intro | **E** collections-and-objects |
| sorted-squares | easy | standard | **E** collections-and-objects |
| can-attend-meetings | medium | standard | **L** (sorting) |
| kth-smallest-sort | medium | standard | **L** (sorting) |
| sort-colors | medium | standard | **L** (sorting) |
| largest-number | hard | advanced | **L** (sorting) |

### intervals (5) — all **L**

meeting-rooms, merge-intervals, insert-interval, meeting-rooms-ii, non-overlapping-intervals

### linked-lists (6)

| ID | Diff | Prog | Dest |
|----|------|------|------|
| reverse-linked-list | easy | standard | **E** data-structures |
| linked-list-cycle | easy | standard | **E** data-structures |
| merge-two-lists | easy | standard | **L** (linked-lists) |
| palindrome-list | easy | standard | **L** (linked-lists) |
| remove-nth-from-end | medium | standard | **L** (linked-lists) |
| copy-random-list | medium | standard | **L** (linked-lists) |

### binary-trees (12) — all **L**

invert-tree, same-tree, max-depth, path-sum, subtree-of-another, is-bst, lowest-common-ancestor, kth-smallest-bst, tree-diameter, build-tree, max-path-sum, serialize-tree

### heaps (5) — all **L**

last-stone-weight, kth-largest, top-k-frequent, k-closest, find-median-stream

### bfs / dfs / graphs / union-find / topological-sort / shortest-path — all **L**

bfs (5), dfs (3), graphs (2), union-find (5), topological-sort (4), shortest-path (3)

### dynamic-programming (13) — all **L**

climb-stairs … edit-distance (full list in §B)

### backtracking (6) — all **L**

### greedy (5) — all **L**

### design (4) — all **L**

### matrices (4)

| ID | Diff | Prog | Dest |
|----|------|------|------|
| transpose-matrix | easy | intro | **E** loops-and-iteration |
| rotate-image | medium | standard | **L** (matrices) |
| set-matrix-zeroes | medium | standard | **L** (matrices) |
| spiral-matrix | medium | standard | **L** (matrices) |

### Totals

| Destination | Challenges |
|-------------|----------:|
| Existing Learn modules | **14** |
| New `leetcode-challenges` | **109** |
| **Total** | **123** |

Pattern lesson counts exclude the 14 migrated-out items:

arrays 4 + two-pointers 5 + hash 3 + window 5 + stacks 2 + prefix 3 + binary-search 4 + sorting 4 + intervals 5 + linked-lists 4 + trees 12 + heaps 5 + bfs 5 + dfs 3 + graphs 2 + uf 5 + topo 4 + shortest 3 + dp 13 + backtracking 6 + greedy 5 + design 4 + matrices 3 = **109**.

---

## Sequential MR plan

### MR0 — Unblock CI (prerequisite)

**Work:** Fix `js-project-form-feedback-003` accepted fixture / checks so `pnpm content:gate` passes on `main`.  
**Accept:** Green `content:gate` including behavioral fixtures; no curriculum moves yet.

### MR1 — Content plumbing + LeetCode section shell

**Work:**

- Add `content/javascript/learn/sections/leetcode-challenges.yaml` (empty lessons or one stub lesson).
- Append section id to `javascript-fundamentals` track.
- Document tag conventions (`pattern:`, `difficulty:`, `progression:`).
- Extend Learn catalog optional difficulty filter **only if** zero visual churn beyond existing filter patterns (else defer to MR4).

**Accept:**

- New module appears in Learn left rail.
- Flat two-column layout unchanged.
- `content:gate` green; no Interview deletion yet.

### MR2 — Migrate 14 into existing modules

**Work:** Insert the 14 challenges into destination section YAML with sensible lesson order; remove those files from Interview loader path; preserve challenge IDs; keep guidance appropriate (`supported`/`independent` as authored).

**Accept:**

- Challenges resolvable via Learn routes only.
- Progress keyed on same challenge ids still applies.
- No duplicate ownership in Interview + Learn catalogs.
- Pedagogical / fixture gate green for moved items.

### MR3 — Migrate LeetCode bulk by pattern batches

Ship in **sub-batches** to keep reviews reviewable (suggested):

1. arrays / two-pointers / hash-maps / sliding-window / stacks / prefix  
2. binary-search / sorting / intervals / linked-lists / matrices  
3. binary-trees / heaps  
4. bfs / dfs / graphs / union-find / topo / shortest-path  
5. DP / backtracking / greedy / design  

**Accept per batch:**

- Pattern lesson exists; challenge order = progression then difficulty.
- IDs / fixtures / hints preserved.
- Interview catalog shrinks monotonically; no double listing.
- `content:gate` + architecture tests green.

### MR4 — Coverage, redirects, Learn UX polish

**Work:**

- Retarget or retire Interview pattern coverage gate; add Learn-tag coverage if still desired.
- HTTP redirects from `/interview/:challengeId` → Learn paths.
- Optional in-module difficulty filter using tags.
- Update AUTHORING.md / home blurbs: coding practice lives in Learn; Interview reserved for mock interviews.

**Accept:**

- Old Interview URLs resolve.
- Coverage baseline honest (no silent inflation).
- Learn catalog still flat; LeetCode lesson list usable on desktop + mobile widths.

### MR5 — Interview interim cleanup

**Work:**

- Empty Interview mode catalog (0 coding problems).
- Minimal interim Interview page (copy only).
- Remove dead Interview authoring templates from “happy path” docs; keep schema types if Phase 3 will reuse wrappers for mock sessions (or park under drafts).
- Stop treating Interview as algorithm shelf in nav helper text.

**Accept:**

- Interview no longer presents LeetCode catalog.
- Learn owns all former coding challenges.
- No V2 mock UI, no placeholder quiz bank.
- Ready for Phase 2 (Projects identity) without content homelessness.

### Phase 2 / 3 (parked)

- **Projects:** multi-file workspace, persistent files, FE/BE scripts, previews — design spike after MR5.
- **Interview V2:** meeting-style mock interviews per the voice roadmap (text → browser TTS → AI feedback → ElevenLabs → STT → realtime) — only after Learn consolidation and Projects distinction.

---

## Acceptance criteria (Phase 1 overall)

1. Every former Interview coding challenge has exactly one Learn owner (existing module or `leetcode-challenges`).
2. Challenge IDs unchanged; historical progress remains meaningful.
3. Learn left rail remains flat; only one new module.
4. Interview algorithm catalog removed; interim page only.
5. No Projects/Interview V2 implementation shipped.
6. `pnpm content:gate` and `pnpm test:architecture` green.
7. Teaching-first stance preserved: hint ladders and fixtures travel with content; scoring remains incidental.

---

## Open questions for review

1. Confirm the **14** existing-module migrations (especially linked-list cycle/reverse vs keeping all LL on LeetCode).
2. Confirm LeetCode module **track position** (end of rail vs after `algorithms-and-problem-solving`).
3. Prefer **redirects** vs soft-404 with link for old `/interview/*` URLs?
4. Should Interview `InterviewProblemSchema` / `content/javascript/interview/` directory be deleted in MR5 or retained empty for Phase 3 mock authoring?

---

## Summary recommendation

Move **14** mis-shelved / foundational drills into existing modules; place **109** recognizable algorithm problems into one new **LeetCode Challenges** module with **pattern-as-lesson** packing; add **no** other modules; clear Interview afterward. Fix CI fixture first, then execute MR1→MR5 without starting Projects or Interview V2.

## P16 — Thin legacy projects retired into Learn (Projects V2)

The three single-file "projects" that were not applications moved into Learn.
Content is never duplicated: a legacy challenge that was a near-copy of an
existing Learn challenge is **aliased** to it instead of copied.

| Legacy challenge | Outcome | Learn home |
|---|---|---|
| `js-project-status-show-001` | moved (id, revision, hints, checks kept) | DOM & Browser → Status Panel |
| `js-project-status-update-002` | moved | DOM & Browser → Status Panel |
| `js-project-test-runner-003` | moved | Testing Fundamentals → Test Runner |
| `js-project-cache-ttl-004` | moved | Performance & Complexity → Expiring Cache |
| `js-project-test-assert-001` | aliased → `js-test-assert-080` | Testing Fundamentals |
| `js-project-test-mock-002` | aliased → `js-test-mock-082` | Testing Fundamentals |
| `js-project-cache-kv-001` | aliased → `js-data-kv-089` | Databases & Data |
| `js-project-cache-select-003` | aliased → `js-data-select-090` | Databases & Data |
| `js-project-cache-memo-002` | aliased → `js-perf-memo-094` | Performance & Complexity |

- Aliases and retired project homes live in
  `packages/learning-engine/src/legacyLocations.ts`.
- `GET /legacy/locations/{legacyId}` resolves any retired Interview or Projects
  id (challenge or project page) to its Learn location. The web app's
  `LegacyRedirectPage` uses it for `/interview/:id` and `/projects/:id`; old
  per-milestone links to application projects open `/projects/v2/:projectId`.
- No database rows are rewritten. `listProgress` projects a completed aliased
  row onto its Learn target (read-only, `xpAwarded: 0`), and completing the
  target later grants no second reward. Drafts for moved challenges keep
  working because their ids are unchanged; drafts of aliased copies remain
  stored but are not offered for the (differently shaped) Learn challenge.
- Migration script: `scripts/migrate-thin-projects-to-learn.ts` (idempotent).
- Learn: 266 challenges. Projects: 10 application projects, no legacy projects.
