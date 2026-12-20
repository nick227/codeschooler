# 38 — How the YAML System Is Wired (Developer Guide)

Status: describes the repo as of December 2026. The code is always the source of truth;
file paths below point at it.

There are **three kinds of YAML** in this repo. Keep them straight and most surprises disappear.

| Kind | Where | Consumed by | Runtime? |
|---|---|---|---|
| Curriculum content | `content/**` | `packages/learning-engine` loaders → Zod schemas in `packages/content-schema` | Yes |
| Tooling config | `content/coverage-*.yaml`, `.github/*`, `pnpm-workspace.yaml` | `gateCoverage.ts`, GitHub, pnpm | No (build/CI only) |
| Architecture manifest | `architecture/platform.yaml` | `pnpm architecture:check` (drift check in CI) | No |

## 1. Data flow

```mermaid
flowchart LR
  Y["content/**/*.yaml"] -->|js-yaml| L["learning-engine loader.ts / interview/content.ts"]
  L -->|"Zod .parse()"| S["content-schema"]
  S --> C["ContentCatalog (validate.ts)"]
  C -->|cross-reference checks| G["content:gate / content:lint"]
  C --> R["yaml-repository.ts / seed.ts"]
  R --> API["apps/server"]
  R -->|seed| DB[("MySQL via packages/db")]
  API --> SDK["packages/sdk (generated)"] --> W["apps/web"]
```

- Parsing: `loader.ts` calls `js-yaml` `load()` then `Schema.parse()`. A schema failure throws; there is no partial load.
- Allowed read locations are declared in
  [`contentPaths.ts`](../packages/learning-engine/src/contentPaths.ts) (`RUNTIME_CONTENT_GLOBS`).
  Tooling files are in `TOOLING_CONTENT_FILES`; `drafts/` and `_templates/` are explicitly non-runtime.
- Cross-file integrity (duplicate ids, skill prerequisites, category refs, section refs from a track, lesson→interview
  links) is **not** done at parse time. It is done by `validate.ts` against an assembled `ContentCatalog`.

## 2. Content layout and composition

```
content/
  skills.yaml                    one file, canonical skill graph (id, category, aliases, prerequisites)
  categories.yaml                allowlisted categories (Projects / Knowledge)
  coverage-targets.yaml          desired Interview pattern counts        (tooling)
  coverage-baseline.yaml         allowed gaps; gate fails only on regressions (tooling)
  javascript/
    learn/
      tracks/                    Track  → ordered sectionIds (by reference)
      sections/                  Section → lessons[] → challenges[] (nested, 1 file per section)
      leetcode/                  1 file per InterviewProblem; synthesized into a virtual section
    projects/                    1 file per Project (milestones, solution guides)
    interview/                   legacy problem dir; loader tolerates it missing/empty
  knowledge/
    subjects.yaml                library structure + reading order
    javascript/                  QuizSet files (*-review.yaml): questions[]
    lessons/                     KnowledgeLesson files (one per lesson)
    assets/assets.yaml           registry for illustrations/diagrams (file bytes served only if registered)
  interview/                     (Mock-interview engine; separate loader)
    taxonomy.yaml  conversation.yaml  consultation.yaml
    banks/*.yaml                 question banks
    blueprints/*.yaml            interview shapes composed from banks
  _templates/  drafts/           non-runtime
```

### Composition rules (who points at whom)

- **Track → Section by id.** `Track.sectionIds` references sections; sections are not nested. This keeps reordering
  a one-file edit ([`track.ts`](../packages/content-schema/src/track.ts)).
- **Section → Lesson → Challenge by nesting.** All challenges live inside the section file. `classes.yaml` is >4k lines.
- **Virtual section.** The track lists `leetcode-challenges`, but no such file exists.
  `loadAllSections()` appends `buildLeetCodeSection()` (from `leetcodeCatalog.ts`) built from `learn/leetcode/*.yaml`.
  If the leetcode dir is empty, the section vanishes and the track reference dangles.
- **Challenge → Skill by id** (`skills: [javascript.variables, …]`). Skills are append-only: ids never change or
  disappear so mastery records stay valid. `skills.yaml` → `category` → `categories.yaml`.
- **Interview blueprint → banks/taxonomy.** Blueprints select from banks by `select`/`scope`; the engine plans at runtime.
- **Knowledge lesson → quiz questions / interview subjects / assets** by id; checked in `validate.ts`.
- **Checks vocabulary.** `checks:` entries (`functionExists`, `functionReturns`, …) must be one of
  `CHALLENGE_CHECK_TYPES` in `packages/content-schema`. `architecture/platform.yaml` lists the same names, and
  `pnpm architecture:check` fails when the two lists differ.

## 3. Loaders (two independent ones)

| Loader | Reads | Missing dir behavior |
|---|---|---|
| `learning-engine/src/loader.ts` | skills, categories, tracks, sections, leetcode, projects, interview (legacy), knowledge quizsets/lessons/library/assets | tracks/sections/projects/quizsets **throw**; leetcode/interview/lessons/library/assets return empty |
| `learning-engine/src/interview/content.ts` | `content/interview/*` (taxonomy, conversation, consultation, banks, blueprints) | throws; files are sorted |

Both only match `*.yaml` (not `.yml`), are **non-recursive**, and read directories in sorted order.
In `loader.ts`, required dirs (tracks, sections, projects, `knowledge/javascript`) throw when missing; optional ones
(`learn/leetcode`, legacy `javascript/interview`, `knowledge/lessons`, subjects, assets) load as empty via `listOptionalYamlFiles`.

`yaml-repository.ts` serves the catalog to the server; `seed.ts` / `seed-cli.ts` push it to MySQL.
There is no live second source (Admin/MySQL dual-write is frozen per `content/README.md`).

## 4. Validation pipeline

| Command | What it checks |
|---|---|
| `pnpm content:lint` | `content-schema/src/lint.ts` — tag canonicalisation, etc. |
| `pnpm content:validate` | `learning-engine validate.ts` — schemas + cross-references on the whole catalog |
| `pnpm content:gate` | validation + pedagogical findings + behavioral checks + coverage vs `coverage-baseline.yaml` |
| `pnpm taxonomy:check` | skills map drift |
| `pnpm sdk:check` | generated SDK vs OpenAPI |
| `pnpm architecture:check` | `architecture/platform.yaml` evaluators, telemetry events and modes vs the code (fails on drift) |
| `pnpm test:architecture` | runtime seam regression suites (judgment, sandbox, projection, attempt lifecycle) |

CI ([`ci.yml`](../.github/workflows/ci.yml)): install → db generate → `content:lint && content:gate && test:content-authoring`
→ `taxonomy:check` → `architecture:check` → typecheck → lint → sdk generate/check → db push → test → `test:architecture` → build → Playwright.
`pnpm check` runs the same order.

## 5. Workspace & CI YAML

- `pnpm-workspace.yaml`: `apps/*`, `packages/*`.
- Packages: `content-schema`, `learning-engine`, `evaluators`, `language-javascript`, `language-typescript`,
  `language-react`, `interview-engine`, `project-runtime`, `telemetry-contract`, `api-spec`, `sdk`, `db`.
  Apps: `web`, `server`.
- `.github/dependabot.yml`: dependency updates only.

## 6. `architecture/platform.yaml`

A declarative inventory: language adapters, evaluator names, guidance policies, telemetry events, content contracts,
runtime isolation defaults (network/storage/timers/dom all **off** unless granted), surfaces and modes
(`learn`, `projects`, `interview`, `knowledge`). Its header says “TypeScript owns behavior”. `pnpm architecture:check` (run in CI) fails if its `evaluators`, `telemetryEvents` or `modes` keys
drift from the code. `guidancePolicies`, `surfaces` and the rest are not machine-checked.

## 7. Authoring workflow

1. `pnpm content:new` (templates in `content/_templates/`) or edit live YAML.
2. `pnpm content:lint && pnpm content:validate` (or `content:validate:target`).
3. `pnpm content:gate` before PR. If you intentionally add a coverage gap, update `coverage-baseline.yaml`.
4. `pnpm content:seed` / `pnpm db:seed` to load a local DB.
5. Never add publishable content outside the runtime paths. See also [AUTHORING.md](./AUTHORING.md).

## 8. Known sharp edges (read before changing the structure)

1. `content/drafts/` is documented as “never loaded” but ~148 files are tracked in git.
2. `leetcode-challenges` in the track is a virtual section (see §2).
3. Section files are huge and monolithic (`classes.yaml` ≈ 4.2k lines); `software-composition`, `-ii`, `-iii` are
   numbered splits rather than named topics.
4. `platform.yaml` `guidancePolicies` lists `assessment`, which is not in the code's `GuidancePolicySchema`; not checked.
