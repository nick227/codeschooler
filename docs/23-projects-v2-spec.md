# 23 — Projects V2 Specification (P0)

**Status:** Locked for pilot implementation  
**Date:** 2026-12-12  
**Pilot:** Tip Calculator (`js-project-tip-calculator`)  
**Feature flag:** `VITE_PROJECTS_V2=true` or `localStorage['code-trainer:projects-v2']='1'`  
**Route:** `/projects/v2/:projectId` (legacy `/projects/:challengeId` unchanged)

Related: [`docs/22-projects-v2-feasibility.md`](22-projects-v2-feasibility.md), [`docs/research/browser-multi-file-runtimes.md`](research/browser-multi-file-runtimes.md), ADR 0001.

---

## Locked product decisions

| Decision | Choice |
|----------|--------|
| Pilot | Tip Calculator |
| Runtime | Existing Worker + opaque DOM iframe + QuickJS Judgment, plus browser VFS |
| WebContainers / Nodebox / npm | Deferred |
| Drafts | Versioned JSON behind `ProjectDraftStore` abstraction |
| OPFS | Deferred until size warrants |
| Challenge IDs | Preserve `js-project-*` on any future Learn moves |
| External network / bare npm imports | Disabled by default |
| Learn | Unchanged |
| Bulk content migration | After pilot acceptance only |

### Content disposition (post-pilot)

| Project | Direction |
|---------|-----------|
| Tip Calculator | Pilot |
| Click Counter | Evolve |
| Form Builder | Evolve |
| Search Interface | Evolve (interactive UI) |
| Task Board | Evolve |
| Shopping Cart | Evolve |
| Expense Tracker | Evolve |
| API Dashboard | First simulated full-stack |
| Status Panel | Learn migration candidate |
| Data Cache | Learn migration candidate |
| Mini Test Harness | Learn migration candidate |

---

## Identity

Projects V2 must deliver all three:

1. **Multiple interconnected files** (imports across modules / HTML+CSS+JS)
2. **Persistent development** (same file tree across milestones)
3. **Working application** (interactive preview, not console-only)

Tabs alone are insufficient.

Workspace composition differs from Learn (file tree + editor + preview), while reusing CodeMirror, design tokens, and Run / Submit / Next.

---

## Security constraints

1. DOM preview remains **opaque-origin** (`sandbox="allow-scripts"` without `allow-same-origin`).
2. Default-deny CSP; no parent credential access.
3. `capabilities.network` defaults to `false` — no CDN / bare specifier fetches in pilot.
4. Caps: max files, max bytes per file, max total snapshot bytes, execution timeout / output bytes.
5. Path validation: reject `..`, absolute paths, null bytes, and non-normalized paths.
6. Local **Run** stays browser-only — no extra application backend requests.
7. Authenticated **Submit** may send a narrowly scoped multi-file payload; server re-evaluates independently (QuickJS + supported Check subset). Never trust client pass/XP.

---

## Evaluation parity stance

QuickJS is **not** a full browser. The pilot proves parity only for:

- Linked multi-file JS modules (relative imports → single evaluation graph)
- `functionExists` / `functionReturns` against module exports
- Tip Calculator receipt checks via QuickJS **minimal DOM** (`document.getElementById` / `createElement` / `appendChild` / `textContent` / `id`)

### Proven limitations (needs approval to expand)

| Limitation | Pilot behavior |
|------------|----------------|
| No full CSSOM / layout / events beyond minimal listeners | Interactive preview uses opaque iframe; Judgment uses minimal DOM only |
| No bare npm / network imports | Linker rejects non-relative specifiers |
| No `export *` / re-export from path | Rejected with a clear ModuleResolutionError |
| Linked modules bind `document` from `globalThis.document` | Prelude sets `globalThis.document` for QuickJS parity with factories |
| Authenticated Submit may send `projectFiles` | Server re-links; client `source` is ignored for Judgment when files are present |
| Project drafts are local JSON only | Server draft merge for multi-file snapshots is deferred |

Any Check or preview behavior outside that subset requires an explicit follow-up approval before expanding.

---

## MR sequence (pilot)

| MR | Deliverable |
|----|-------------|
| P0 | This spec lock |
| P1 | VFS + versioned JSON project drafts |
| P2 | File explorer + multi-file CodeMirror |
| P3 | Isolated HTML/CSS/JS interactive preview |
| P4 | Module resolution + Judgment/QuickJS parity for supported Checks |
| P5 | Project session + milestones on shared tree |
| P6 | Tip Calculator pilot acceptance |
| P7 | Catalog redesign proposal (after pilot) |
