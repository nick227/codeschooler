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

## Checklist before merge

1. Replace every `TODO` in the scaffolded file.
2. Use stable IDs; never rename published activity IDs. Bump `revision` when checks or learning objectives change.
3. Projects/Knowledge require an allowlisted `category`.
4. Interview requires an authored `pattern`.
5. Challenges need accepted + rejected authoring fixtures and a working reference solution. Do not endorse objective-bypassing accepted fixtures; if the evaluator cannot reject a bypass, document the limitation.
6. Hint ladders follow the teaching-first table above. Levels 1–2 must not be bare `return`/`function` dumps (gate warning `teaching_hint_shape`).
7. Interview problems require `progression`. Projects require **≥2 milestones** (gate error `thin_project` / `missing_progression`).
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
