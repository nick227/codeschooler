# Content authoring

YAML under [`content/`](../content/README.md) is the curriculum source of truth for this phase.

## Quick start

```bash
pnpm content:new <pillar> --archetype <name> --id <id> --module <module-id> [--title "Title"]
```

| Pillar | `--module` means | Output path |
|--------|------------------|-------------|
| `learn` | section id | `content/javascript/learn/sections/<module>.yaml` |
| `projects` | category id (see `content/categories.yaml`) | `content/javascript/projects/<id>.yaml` |
| `interview` | pattern id | `content/javascript/interview/<id>.yaml` |
| `knowledge` | category id | `content/knowledge/javascript/<id>.yaml` |

Templates live in `content/_templates/` (not loaded at runtime).

## Archetypes

| Pillar | Archetypes |
|--------|------------|
| Learn | `implementation`, `debugging`, `refactoring`, `output-prediction`, `code-completion` |
| Projects | `greenfield`, `feature-addition`, `bug-fixing`, `architecture` |
| Interview | `coding-problem`, `technical-explanation`, `system-design`, `code-review` |
| Knowledge | `concept-assessment`, `code-interpretation`, `comparison`, `scenario-analysis` |

## Checklist before merge

1. Replace every `TODO` in the scaffolded file.
2. Use stable IDs; never rename published activity IDs.
3. Projects/Knowledge require an allowlisted `category`.
4. Interview requires an authored `pattern`.
5. Challenges need accepted + rejected authoring fixtures and a working reference solution.
6. While editing one item: `pnpm content:validate:target --id <id>`.
7. Before merge: `pnpm content:gate` (`--json`, `--only structural|behavioral|pedagogical|coverage`, `--skip-behavioral` while iterating).
8. For Learn sections, add the section id to the track’s `sectionIds` if you created a new section.

## CI / agent contract

- `pnpm check` runs `pnpm content:gate` (not validate alone).
- Prefer `content:validate:target` while editing one item; never skip the full gate on merge.
- Coverage gaps listed in `content/coverage-baseline.yaml` are allowed; new gaps fail the gate until the baseline is deliberately updated.

## Do not

- Edit `content/drafts/` for product changes (archive only).
- Invent a second runtime content source.
- Ship schema/API changes that silently drop catalog fields such as `topic`.
- Expand curriculum by changing the learning engine / API / frontend unless the gate proves a real contract gap.
