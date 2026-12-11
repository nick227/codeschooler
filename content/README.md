# Curriculum content (YAML source of truth)

For V1 hardening, **git-managed YAML under this tree is the only runtime curriculum source**.

## Runtime-loaded paths

Loaders in `packages/learning-engine` read **only**:

| Path | Content |
|------|---------|
| `skills.yaml` | Canonical skill graph |
| `categories.yaml` | Allowlisted module categories (Projects / Knowledge topics) |
| `javascript/learn/tracks/` | Learn tracks |
| `javascript/learn/sections/` | Learn sections / lessons / challenges |
| `javascript/projects/` | Projects |
| `javascript/interview/` | Interview problems |
| `knowledge/javascript/` | Knowledge quiz sets |
| `coverage-targets.yaml` | Coverage audit targets (tools, not learner API) |
| `coverage-baseline.yaml` | Allowed coverage gaps; regressions beyond this fail `content:gate` |

Do **not** put publishable curriculum under other directories.

## Non-runtime paths

| Path | Role |
|------|------|
| `drafts/` | **Archive only** — never loaded by the app. Do not edit for product changes. |
| `_templates/` | Scaffold templates for `pnpm content:new`. Not loaded at runtime. |

## Authoring rule

Edit live paths above → validate → review → merge.  
Do not introduce a second active content source (Admin/MySQL dual-write stays frozen for this phase).
