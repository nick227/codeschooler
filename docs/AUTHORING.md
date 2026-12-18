# Content authoring

YAML under [`content/`](../content/README.md) is the curriculum source of truth for this phase.

**Product stance:** teaching first, practice second, assessment third. Success is what learners can understand and build — not how many items we publish. Related topics across pillars are good; repeated educational *experiences* are not.

## Pillar acceptance standards

| Pillar | Purpose | Desired outcome | Accept when |
|--------|---------|-----------------|-------------|
| **Learn** | Guided skill development | I can implement this. | Module sequences include intro → guided → applied → **independent transfer** → Knowledge **concept-check**. Skills on guided / transfer / concept-check match exactly (`validate.ts`). |
| **Projects** | Practical software engineering | I can build something useful. | Multi-stage work that yields working software (UI/state/validation/errors). Not a Learn drill with milestone chrome. Prefer DOM/state contracts over `console.log`-only checks. |
| **Interview** | Independent problem-solving | I can solve and explain this. | Teaching-first hint ladders; set `difficulty` + `progression` on every problem. Pattern coding lives in track `leetcode-patterns` (default when `track` omitted). Tracks `explanation` / `system-design` are reserved for later. Scoring is incidental. |
| **Knowledge** | Conceptual understanding | I understand why this works. | Prefer predict-output, comparison, scenario, misconception checks. Do not mirror a single Interview problem’s recipe. Breadth across JS, browser, async, practices, architecture, testing, HTTP, data. |

See also [`docs/20-curriculum-quality-audit.md`](20-curriculum-quality-audit.md).

## Teaching-first hint ladder

Every coding challenge with hints should provide a complete path a beginner can follow to a working solution:

| Level | Purpose | Write |
|------:|---------|-------|
| 1 | Understand | Problem meaning, constraints, concept |
| 2 | Approach | Strategy / algorithm and relevant language features |
| 3 | Implement | Pseudocode or partial structure |
| 4 | Solution | Full working solution **with** a short explanation |

Do not dump bare solution code at L1/L2 without reasoning. Revealing the answer at L4 is expected — this is a teaching tool.

For **Learn** challenges (including LeetCode modules under `content/javascript/learn/leetcode/`), `pnpm content:gate` enforces blocking `error`-level standards:
- `instruction` & `examples`: Keep `instruction` focused on requirements, constraints, and expected behavior (concise prose, bullet lists, inline backticks, and fenced blocks where helpful; do not embed algorithm walkthroughs or standalone `Examples:` sections in `instruction`). Provide 1–3 verified `examples` (`{ label?, input?, output, explanation? }`), using `label` + `output` (without artificial `input`) for console-output, variable, or DOM drills.
- `references`: 2–4 tailored `ChallengeReference` items, each with non-empty `title`, `summary`, and `relevance` (no verbatim `referenceSolution` leaks). Use `references` for conceptual notes and interview relevance rather than putting them in `instruction`.
- Complete 4-level hint ladder (levels 1–4) regardless of `guidance` (use L1–L3 for problem-solving intuition, algorithm steps, and blueprints).
- Levels 1–2 (`teaching_hint_shape` / `hint_quality`): at least 70 characters of explanatory prose and no bare code dumps.
- Level 3 (`hint_quality`): actionable implementation blueprint of at least 45 characters, distinct from levels 2 and 4.
- Level 4 (`hint_quality`): at least 50 characters / 8 words of prose explaining *why* the solution works plus working code (fenced block).

## Cancellation and events in challenges

Learn challenges may use `AbortController`, `AbortSignal`, `EventTarget`,
`Event`, `CustomEvent`, `DOMException` and `queueMicrotask`: the QuickJS
authority provides them through `abortControllerPrelude()`, with browser-compatible behavior for the covered cases. Check error `name`s and abort `reason`s, never platform
error messages, which differ between browsers. Before a challenge relies on
behaviour the parity corpus (`packages/language-javascript/src/abortParityCorpus.ts`)
does not cover yet, add a case there; the server and browser parity tests then
verify agreement for those cases.

## Learn evidence sequences

For a skill sequence `*-v1`:

1. Tag one guided challenge: `evidence: { sequenceId, role: guided-practice }`.
2. Add one **independent** transfer in a different scenario: `role: transfer` (same skill set).
3. Ship a Knowledge quiz with `mode: checkpoint`, `purpose: concept-check`, `evidenceSequenceId` matching the sequence (same skill set across all questions’ union).

Gold template: `variables-v1` (`js-create-variable-004` → `js-transfer-variables-008` → `variables-concept-check`).

## Quick start

```bash
pnpm content:new <pillar> --archetype <name> --id <id> --module <module-id> [--title "Title"]
```

| Pillar | `--module` means | Output path |
|--------|------------------|-------------|
| `learn` | section id | `content/javascript/learn/sections/<module>.yaml` |
| `projects` | category id (see `content/categories.yaml`) | `content/javascript/projects/<id>.yaml` |
| `interview` | pattern id | `content/javascript/learn/leetcode/<id>.yaml` (Learn LeetCode module; Interview schema retained) |
| `knowledge` | category id | `content/knowledge/javascript/<id>.yaml` |

Templates live in `content/_templates/` (not loaded at runtime).

## Archetypes

| Pillar | Archetypes |
|--------|------------|
| Learn | `implementation`, `debugging`, `refactoring`, `output-prediction`, `code-completion` |
| Projects | `greenfield`, `feature-addition`, `bug-fixing`, `architecture` |
| Interview | `coding-problem`, `technical-explanation`, `system-design`, `code-review` |
| Knowledge | `concept-assessment`, `code-interpretation`, `comparison`, `scenario-analysis` |

Use archetypes as activity diversity over time — illustrative targets, not hard quotas per file.

## Application projects

Projects are multi-file applications that grow milestone by milestone in the
same files. Single-buffer drills belong in Learn (gate error `legacy_project`).

### Layout

```
content/javascript/projects/<id>.yaml          metadata, milestones, hints, checks
content/javascript/projects/trees/<tree>/
  starter/**                                   what the learner starts with
  solutions/<milestone-id>/**                  worked-solution overlay for that milestone
  checks/**                                    harness modules, served at /__checks__/**
```

Solutions are **cumulative overlays**: the solved tree for milestone N is
`starter` + overlays 1…N. The loader synthesizes, for every milestone, the
reference (solved tree through N), a rejected *previous milestone tree*
(through N-1, so each milestone must add tested behavior), and a level-4
worked-solution hint built from the overlay and `solutionNotes`.

### YAML essentials

- Project-level `references` (at least two tailored concept cards) and
  `solutionGuide` explain concepts and how the finished application fits
  together. These appear in their own guide tabs; milestone hints remain
  grouped across the project. Every application project must include a
  `solutionFileGuides` entry for each final solution file. Each entry gives a
  clear instruction; the UI pairs it with copyable code from the final
  cumulative solution. Start `solutionGuide` with one concise paragraph that
  summarizes the solution approach. Do not duplicate source code in the guide.
- `application`: `kind: application`, `difficulty`, `technologies`,
  `buildSummary`, `outcomes`, `tree`, `entry` (`html`, `js`, `css`, and
  `server` for simulated backends), `runtime` (`dom`, `storage`,
  `virtualApi`; `network` is always `false`), `defaultOpen`.
- Each milestone: `focusPaths` (files the learner edits — the worked solution
  must change at least one), `evaluate` (a `/__checks__/*.js` harness),
  `requirements` checklist, `solutionNotes` (why, not just what), hint levels
  1–3, `functionReturns` checks against harness exports, and optional
  `fixtures.accepted` / `fixtures.rejected` overlays (milestone level, not under
  `challenge`).
- Every skill a milestone uses must appear in the project's `skills:`.
- Labels containing commas inside flow mappings must be quoted.

### Harness patterns

- `import { bodyHtml, readFile, hasFile } from 'virtual:project'` is available
  only to checks. Mount with `root.innerHTML = bodyHtml()` and call the
  learner's exported `mountX(app, deps)`.
- Pass fixed sample data and fake storage into the learner's code so earlier
  milestones keep passing when the learner edits data files.
- Async apps: `await` a short microtask loop (`for (…80) await Promise.resolve()`)
  before reading the DOM — Judgment has no timers.
- Simulated backends: `import { createServer } from 'virtual:server'` in
  `/server/**`; export `app` from the server entry (auto-connected for the
  preview). Checks build a fresh app per check and use `request(app, …)` or
  `connect(app, { log: false })` with the learner's client. Put code both sides
  share in `/shared/**`. Tell learners the backend is a browser simulation.
- Stay inside the Judgment DOM subset in `docs/23-projects-v2-spec.md`.
- Re-exports are not supported: `import { a } from '../x.js'; export { a };`.

### Audit rules (validator + gate)

Structural (`pnpm content:validate`): starter links from `entry.js`, connects
≥3 local modules, no bare imports, every milestone has an overlay that links,
its `focusPaths` exist and are changed by the overlay, `evaluate` resolves,
hint levels 1–3 exist, `solutionNotes` ≥40 characters, ≥2 checks.
Pedagogical (`pnpm content:gate`): ≥3 milestones, ≥1 authored rejected fixture
per project (a realistic mistake), and a warning when an instruction does not
name the file to edit. Behavioral: every reference passes and every rejected
fixture fails in both browser Judgment and QuickJS.

### Workflow

1. Write `starter/`, then each `solutions/<milestone>/` overlay, then `checks/`.
2. `pnpm content:validate` and `pnpm exec tsx scripts/project-debug.ts <project-id>`
   (shows each fixture's result and each check's actual value).
3. Fixture suites: `packages/evaluators` `curriculum-fixtures.test.ts` and
   `apps/server` `authoritative-fixtures.test.ts`.
4. Add a scenario to `apps/web/e2e/project-apps.spec.ts` that drives the solved
   app in the real preview.
5. `pnpm content:gate` before merge.

## Code in questions

Knowledge questions and Interview items follow one presentation standard.

- **The prompt is conversational.** It asks the question and refers to the
  code: "What does this print?" The program goes in the question's `code`
  field, which keeps its lines and indentation, is shown as a highlighted,
  numbered block, and is never captioned, put in the transcript or read
  aloud.

  ```yaml
  prompt: What does this print?
  code:
    language: javascript
    source: |-
      function add(a, b) {
        return a + b;
      }
      console.log(add(2, 3));
  ```

- **Short expressions stay inline.** `console.log(7 >= 7)`, `items.length`,
  `{ ok: false, error }` and one-line guards such as `if (!input) return;`
  read well inside a sentence.
- **An option or explanation that is itself a program** uses a multi-line
  ```` ```js ```` fenced block, because an option cannot carry its own `code`
  field. Prompts and other spoken lines never contain fences.
- **Interview reuse.** A Knowledge question's `code` becomes the interview
  item's code. An authored `ref: knowledge:` item may set its own `code`,
  which wins.
- **The gate checks it.** `content:gate` fails a Knowledge question or
  Interview item that writes a program inline or as a bare string (at least
  40 characters, and several statements or a function or control-flow block;
  `language-javascript/src/inlineCode.ts`). The same rule is an error in
  Learn and Projects instructions and hints.
- **Hints and worked solutions.** A hint that gives code writes it as a
  ```` ```js ```` fenced block. A project's worked solution shows each file
  as a block captioned with its path (```` ```js js/main.js ````).

## Knowledge lessons

Knowledge is a library of **focused modules**: subject → topic → module
(docs/34). Each module teaches one concept, in the amount its questions need.

- **Library** (`content/knowledge/subjects.yaml`): each subject is a
  curriculum category (`content/categories.yaml`), so Knowledge, Learn,
  Projects and Interview share one taxonomy. Topics list their modules in
  recommended reading order; nothing is locked. Every module is placed once.
- **Module** (`content/knowledge/lessons/<id>.yaml`, schema
  `packages/content-schema/src/knowledgeLesson.ts`): `title` (one concept),
  `summary` and `objectives` (metadata only, not shown on the page),
  `difficulty`, `technologies`, canonical `skills`, usually one section of
  `blocks`, `reinforcement` questions and `related` Learn challenges,
  Projects, Interview subjects and other modules.
- **Editorial standard:** [Knowledge editorial standard](36-knowledge-editorial-standard.md).
  Use the length and examples the concept needs. No hard paragraph, section,
  figure or code-line quotas. Readability findings are advisory. Preserve the
  existing focused-module layout and avoid decorative or repetitive blocks.
- **Blocks:** `prose` (paragraphs separated by blank lines), `terms`,
  `callout`, `example` (its `output` is run and compared by the gate),
  `check` (a question asked at that point; rarely needed in a module), and
  visuals: `anatomy`, `annotated-code`, `bands`, `table`, `comparison`,
  `sequence`, `chart` and `image`.

Start from the concept and the learner's prerequisites. Establish the problem,
explain the behavior, introduce terminology, demonstrate it and explain the
reasoning. Review existing questions against the teaching; every question must
be answerable from the module and its stated prerequisites. Use direct language
and meaningful examples. Put common mistakes in the reading or answer feedback.

Questions live in quiz-set files under `content/knowledge/javascript/` and
are referenced by id, so evidence, revisions and completion keep working. A
quiz set whose questions are all taught by modules leaves the catalog. Every
question a module asks needs answer-specific `feedback` in its `answer`: one
note per option (or `"true"` and `"false"`, or one per matching row). The
learner sees the note for their choice and for the correct answer the moment
they answer. `content:validate` fails a module question without it.

Write questions about situations developers actually meet, in plain words.
Each distractor should be a mistake a real person makes. Avoid puzzles whose
difficulty is in the wording.

### Visual assets

Prefer the data-driven visuals above whenever precision matters: they are
exact, accessible, responsive and in the lesson's colours. Use an `image`
when a picture explains something they cannot, such as an architecture or a
journey through several systems. Register each file in
`content/knowledge/assets/assets.yaml` with:

- `alt`: the information the picture shows, for screen readers;
- `caption`: what to notice, shown under the picture;
- `provenance`: how it was made, by whom, and the tool for generated work.
  This is a record for the team and is never shown to readers;
- `attribution`: only for work whose licence requires credit. It is the one
  line shown beside the caption;
- `review`: what curriculum QA found when checking it for technical
  accuracy (labels, values, arrows and claims against the lesson's text).
  It is a record, not a publishing gate.

Only files in the registry are served. SVGs may not contain scripts, event
handlers, `foreignObject` or outside references (`content:validate` checks).
No stock imagery or decoration.

## Knowledge question quality

A Knowledge question should teach as well as test. `content:gate` enforces the
structural parts (`learning-engine/src/knowledgeFindings.ts`), and the
behavioral gate runs every predict-output program.

- **Match the format to the prompt.** A `true-false` prompt is a statement to
  judge, never a question. Matching, ordering and choice questions use their
  own types; the quiz page renders every type in the schema.
- **One correct option** for `multiple-choice`, `predict-output`,
  `identify-bug` and `choose-better-implementation`; use `multiple-select`
  when several are correct. Offer at least three options, except for
  two-way implementation comparisons.
- **Distractors are real mistakes**, such as off-by-one errors, confusing `==`
  with `===`, or `for...in` with `for...of`, never filler like "Style a webpage
  with CSS". Keep them about as long and as specific as the answer.
- **Vary the answer.** The correct option must not sit in the same position
  across a set or in most of the catalog, and true and false must each be at
  least a quarter of true-false answers. Write false statements as plausible
  misconceptions.
- **Explanations teach why** (at least 15 words, with reasoning beyond the
  answer's own wording): state the mechanism, why the tempting distractor
  fails, and a practical consequence or example.
- **Prefer understanding to recall.** Use a short program, a scenario or a
  consequence ("why does this fail?") rather than a definition to recite.
- **predict-output carries its program in `code`.** The gate runs it with a
  captured `console.log` (including promise callbacks and timers) and
  compares the output with the marked answer, ignoring spacing and quote
  style. Write a label for several log lines as `first, then second`.
- **No repeats** across sets. Interview blueprints also check similarity.
- **Quote every label** (`label: "…"`). An unquoted comma inside a flow
  mapping cuts the label short; the schema now rejects the stray key it
  leaves behind.
- **Revisions.** Wording, explanations, distractor rewrites and option order
  keep the `revision`. Bump the question's `revision` (and its quiz set's)
  when the expected answer changes or the question is replaced: a set counts
  as complete only when every question has a correct answer at its current
  revision, so earlier answers to a changed question stop counting.

## Checklist before merge

1. Replace every `TODO` in the scaffolded file.
2. Use stable IDs; never rename published activity IDs. Bump `revision` when checks or learning objectives change (Knowledge: when a question's expected answer changes; see *Knowledge question quality*).
3. Projects/Knowledge require an allowlisted `category`.
4. Interview requires an authored `pattern`.
5. Challenges need accepted + rejected authoring fixtures and a working reference solution. Do not endorse objective-bypassing accepted fixtures; if the evaluator cannot reject a bypass, document the limitation.
6. Hint ladders follow the teaching-first table above. Levels 1–2 must not be bare `return`/`function` dumps (`teaching_hint_shape`: **blocking error** for Learn challenges, warning elsewhere), and Learn challenges must satisfy `missing_references` and `hint_quality` thresholds (complete 1–4 ladder, L1–2 ≥70 chars prose, L3 ≥45 chars distinct, L4 explained solution + code).
7. Interview problems require `progression`. Projects must be multi-file applications with **≥3 cumulative milestones** (gate errors `legacy_project`, `thin_application`, `no_mistake_fixture`; see *Application projects* below).
8. While editing one item: `pnpm content:validate:target --id <id>`.
9. Before merge: `pnpm content:gate` (includes **behavioral** fixtures unless explicitly skipped while iterating).
10. For Learn sections, add the section id to the track’s `sectionIds` if you created a new section.
11. Do not inflate `coverage-baseline.yaml` to hide new gaps.

## CI / agent contract

- `pnpm check` runs `pnpm content:gate` (not validate alone).
- Prefer `content:validate:target` while editing one item; never skip the full gate on merge.
- Coverage gaps listed in `content/coverage-baseline.yaml` are allowed; new gaps fail the gate until the baseline is deliberately updated.
- Prefer YAML-only changes; do not expand evaluators/runtime/backend without explicit approval.

## Do not

- Edit `content/drafts/` for product changes (archive only).
- Invent a second runtime content source.
- Ship schema/API changes that silently drop catalog fields such as `topic`.
- Expand curriculum by changing the learning engine / API / frontend unless the gate proves a real contract gap.
- Weaken tests to accommodate content.

## Interview content (Interview V2)

Interviews live under `content/interview/` (spec: `docs/25-interview-v2-spec.md`).

| File | Holds |
|---|---|
| `taxonomy.yaml` | Roles, languages (`executable: true` only for JavaScript), technologies, subjects (with Learn sections and Knowledge sets used for recommendations) |
| `conversation.yaml` | Default interviewer dialogue: acknowledgements, clarifications per format, repeat and hint lines |
| `banks/*.yaml` | Reusable items, plus `includes:` that reference existing Knowledge quiz sets and Learn challenges |
| `blueprints/*.yaml` | One interview each: interviewer, intro and outro, sections that select items by subject, format, kind, language and technology, with a count per length |

**Rules**

- **Don't copy.**
  - To reuse a Knowledge question, use `ref: knowledge:<questionId>` or a
    `source: knowledge` include.
  - Coding items are `ref: learn:<challengeId>` (or a `source: learn`
    include with LeetCode `patterns:` and `difficulty:`). The Learn challenge
    supplies checks and hints.
- **Ids.** Authored item ids start with `iq-`. They must not collide with
  Learn ids or the reserved route words `setup`, `room`, `review`,
  `history` and `local`.
- **Formats.**
  - `choice`: with `kind: concept | interpretation | code-review` and an
    optional `code:` snippet (see [Code in questions](#code-in-questions)).
  - `factual`: a short question with one bounded answer (docs/27 §3.2),
    in `content/interview/banks/factual.yaml`. It needs `answer.accepted`
    (the first value is shown as the answer), optional `answer.incorrect`
    values with `feedback`, and an `explanation`.
    - `answer.match` opts into normalization: `case: sensitive` for code
      tokens, `articles: true`, explicit lower-case `wrappers` such as
      `"it returns"`, and `numeric: true`.
    - Anything not matched is **unrecognized**: it isn't marked wrong and
      never calls AI. List every common correct form you can; leave rare
      alternatives unlisted rather than adding fuzzy rules.
    - The gate rejects accepted values longer than six words, values that
      are equal after normalization, and values that are both accepted and
      incorrect. Use `when: correct | incorrect` for follow-ups.
    - Add `factual` to a section's `formats` to let the planner pick them.
  - `coding`
  - `short-response`: a discussion question. It requires `keyPoints`
    (each with `terms`) and a `modelAnswer`. Answers are **not graded**:
    the review shows the key points as what interviewers look for, and
    follow-ups can only use `when: answered`. The `terms` remain for older
    keyword-scored sessions; new items can leave them out.
    - Every key point needs a stable `id`: it is the criterion that AI
      feedback refers to. Never reuse an id for a different point.
    - Every live discussion question (and every design `wrapUp`) needs a
      `coaching:` block: `purpose`, `recommendations` (at least one), and
      optionally `concepts`, `mistakes`, `followUpQuestions` and
      `examples: [{label, answer}]`. The review shows it to every candidate,
      so AI feedback never has to regenerate general advice.
    - Behavioral questions live in `banks/behavioral.yaml` (subjects
      `introductions` and `behavioral`) and carry no language tags.
- **Résumé-informed questions.** The `experience` block in
  `content/interview/conversation.yaml` holds everything shared by
  personalized questions: section title, opening line (`{experience}` is a
  documented résumé fact), criteria, coaching, model answer, hints and the
  text shown after the résumé is deleted. The questions themselves come from
  the candidate's stored analysis and never enter a bank.
- **Résumé consultation.** `content/interview/consultation.yaml` holds the
  consultant, intro lines (personalized and general), acknowledgements and
  one entry per topic (experience, expertise, strengths, evidence, roles,
  preparation, compensation): a transition, a general question and the
  guidance shown after each answer. The gate requires every topic exactly
  once. Guidance is authored only, never generated; compensation guidance
  must not quote salary figures.
  - `design`: `stages` of choice questions plus a `wrapUp`. Only the
    stages are scored; the written wrap-up is ungraded.
- **Teaching material.** Every choice answer needs an `explanation`. Add
  `hints:` and, where the defaults don't fit, `clarifications:`.
- **Follow-ups.** `followUps:` fire deterministically, at most three per
  item and one level deep:
  - `correct`, `incorrect`, `partial`, `answered`
  - `passed` or `failed` for coding
  - `selected:<optionId>`
- **Scope and relevance.** Every blueprint declares
  `scope: {languages: […], technologies: […]}`.
  - The planner only picks items that are untagged (language- and
    technology-independent) or share a tag with the scope. This applies to
    every section, follow-up and custom interview.
  - Tag what an item depends on:
    - A code snippet's language must be in the item's `languages:`. Only
      `text`, `shell`, `bash`, `http`, `json`, `yaml` and `dockerfile` are
      neutral.
    - Express, `node:` imports, `require`, React hooks or Angular decorators
      in the code need the matching `technologies:` tag.
    - Leave generic engineering questions untagged so every interview can use
      them.
  - Section `languages:`/`technologies:` filters must sit inside the scope.
  - Choose subjects for what a question is about. A client-side design
    question tagged `system-design` would appear in backend interviews.
- **Follow-ups fit their parent.** A follow-up must carry all of its
  parent's subjects and seniority levels, and no language or technology the
  parent lacks. Otherwise it could fire in an interview it doesn't belong to.
- **Seniority is honest.** Tag the levels a question genuinely suits. If a
  blueprint then can't fill a section, author more questions; don't widen
  tags or weaken filters to pass the coverage check.
- **No repeats; retire, don't delete.**
  - The gate rejects plannable items whose prompts are near-identical (word
    overlap ≥ 0.65).
  - Saved interviews reference item ids, so never delete an item that has
    shipped. Mark an authored item `retired: true`, or list a Knowledge or
    Learn id under the include's `retire:`. Retired items still open in old
    reviews but are never planned.
- **Coverage is checked across seeds.** The dry run plans every blueprint
  with 16 seeds per seniority, length and custom subject, because sections
  share items.
- **Option order doesn't matter.** Write options in any order; the room
  shuffles options, ordering items and matching choices per interview.
- **Model answers must pass their own checklist.** A test
  (`packages/evaluators/src/__tests__/questions.test.ts`) fails if a
  `modelAnswer` doesn't hit at least one term of every key point. Terms match
  word prefixes, so `bubbl` matches "bubbles" and "bubbling".
- **YAML gotchas.** Quote or spell out option ids that look like numbers or
  booleans (`24`, `true`, `no`); use `twenty-four`, `prints-true`.
- **Coverage.** `pnpm content:gate` dry-runs every blueprint at every
  advertised seniority and length (and for each custom subject). A section
  that can't be filled fails the gate: author more items or lower its count.
- **Interviews never award XP, mastery or curriculum completion.**
