# Curriculum content (YAML source of truth)

For V1 hardening, **git-managed YAML under this tree is the only runtime curriculum source**.

## Runtime-loaded paths

The authoritative list is `RUNTIME_CONTENT_GLOBS` in
`packages/learning-engine/src/contentPaths.ts`. Loaders in `packages/learning-engine` read **only**:

| Path | Content |
|------|---------|
| `skills.yaml` | Canonical skill graph |
| `categories.yaml` | Allowlisted module categories (Projects / Knowledge topics) |
| `javascript/learn/tracks/` | Learn tracks |
| `javascript/learn/sections/` | Learn sections / lessons / challenges |
| `javascript/learn/leetcode/` | LeetCode-style problems, synthesized into the `leetcode-challenges` Learn section |
| `javascript/projects/` | Projects |
| `knowledge/javascript/` | Knowledge quiz sets |
| `knowledge/lessons/` | Knowledge lessons |
| `knowledge/subjects.yaml` | Knowledge library structure and reading order |
| `knowledge/assets/` | Registered illustrations/diagrams (`assets.yaml` registry plus files) |
| `interview/` | Mock-interview content: `taxonomy.yaml`, `conversation.yaml`, `consultation.yaml`, `banks/`, `blueprints/` |

Only `*.yaml` files are read (not `.yml`), non-recursively, in sorted order.

Required directories (tracks, sections, projects, `knowledge/javascript`) must exist or loading fails.
Optional ones (`learn/leetcode`, `knowledge/lessons`, `knowledge/subjects.yaml`, `knowledge/assets/assets.yaml`)
load as empty when absent.

> `javascript/interview/` is **not** a live content location: interview-style problems now live in
> `javascript/learn/leetcode/`. The loader still tolerates that legacy directory being absent or empty
> (it is still in `RUNTIME_CONTENT_GLOBS`); do not add content there.

## Tooling-only files

| Path | Role |
|------|------|
| `coverage-targets.yaml` | Coverage audit targets (tools, not learner API) |
| `coverage-baseline.yaml` | Allowed coverage gaps; regressions beyond this fail `content:gate` |

## Non-runtime paths

| Path | Role |
|------|------|
| `drafts/` | **Archive only** — never loaded by the app. Do not edit for product changes. |
| `_templates/` | Scaffold templates for `pnpm content:new`. Not loaded at runtime. |

## Authoring rule

Edit live paths above → validate → review → merge.  
Do not introduce a second active content source (Admin/MySQL dual-write stays frozen for this phase).
