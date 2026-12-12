# 22 — Projects V2 Feasibility Spike

**Status:** Research complete — awaiting review before production implementation  
**Date:** 2026-12-12  
**Scope:** Transform Projects from milestone-chained single-file challenges into genuine multi-file software experiences.  
**Non-goals:** Production implementation · Interview V2 · Learn regression · remote execution farm.

---

## Executive verdict

Projects today are **Learn drills with milestone chrome**: each milestone is an independent single-file Challenge, drafts are one string per `challengeId`, and there is no shared filesystem, ES module graph, or live multi-surface app. That fails the product bar in [`docs/05-project-progression.md`](05-project-progression.md) and [`docs/AUTHORING.md`](AUTHORING.md).

**Recommended path:** extend our existing Worker + opaque-origin DOM iframe + QuickJS Judgment stack with a **browser Virtual File System (VFS)** and **import-map / blob-URL preview**, rather than adopting WebContainers or Nodebox as the default runtime.

| Goal | Feasible in-browser without paid Node-in-browser? | Notes |
|------|:-------------------------------------------------:|-------|
| Multi-file HTML/CSS/JS apps | Yes | Opaque iframe + import maps + blob URLs |
| Persistent files across milestones | Yes | Project-scoped draft (JSON / OPFS) |
| ES module imports (relative) | Yes | Rewrite → virtual namespace → import map |
| Live application preview | Yes | Extend current DOM `srcdoc` host |
| Multi-file / integration Checks | Yes with new Check types | Keep shared Judgment |
| Simulated FE↔BE | Yes | In-iframe mock router / Service Worker |
| Real Node servers / npm install | Partial / paid | WebContainers or Nodebox — Phase 3+ only |
| Authoritative XP without trusting client | Yes | Submit file tree; QuickJS multi-file loader |

**Do not** make WebContainers the V1 dependency: commercial license for for-profit use ([WebContainers commercial usage](https://webcontainers.io/enterprise)), COOP/COEP cross-origin isolation ([quickstart](https://webcontainers.io/guides/quickstart)), and Node-heavy surface area exceed what early Projects need.

**Preserve:** Learn single-file workspace, green CI, Execution → Judgment → Submission ADR ([`docs/adr/0001-execution-judgment-submission.md`](adr/0001-execution-judgment-submission.md)).

---

## 1. Current-state audit

### 1.1 Inventory (11 projects / 36 milestones)

| Project | Category | Ms | Runtime | Shape today | V2 recommendation |
|---------|----------|---:|---------|-------------|-------------------|
| Tip Calculator | `javascript.fundamentals` | 4 | worker → **dom** | Pure calc then DOM receipt | **Evolve** — flagship multi-file form app |
| Form Builder | `engineering.practices` | 3 | worker → **dom** | Validate then DOM feedback | **Evolve** — multi-file form + CSS |
| Click Counter | `dom.manipulation` | 3 | **dom** | Tiny interactive counter | **Evolve** (starter) or merge with Status Panel |
| Status Panel | `dom.manipulation` | 2 | **dom** | Thin DOM message panel | **Migrate to Learn** (or absorb into Click Counter) |
| Search Interface | `javascript.collections` | 4 | worker | Function pipeline only | **Evolve** with HTML list UI **or** migrate pipeline steps to Learn |
| Task Board | `engineering.architecture` | 3 | worker | Domain store, no UI | **Evolve** — store + board preview |
| Shopping Cart | `engineering.architecture` | 3 | worker | Cart ops + receipt text | **Evolve** — cart modules + preview |
| Expense Tracker | `engineering.data` | 3 | worker | Ledger functions | **Evolve** — ledger + summary UI |
| API Dashboard | `engineering.http` | 4 | worker | HTTP helpers, no network | **Evolve** — mock API + dashboard UI (FE/BE simulation pilot) |
| Data Cache | `engineering.data` | 4 | worker | KV/TTL/memo/select | **Migrate core to Learn**; optional later as backend module of API app |
| Mini Test Harness | `engineering.testing` | 3 | worker | Assert/mock/runner | **Migrate to Learn** (or late “test your app” milestone) |

**Totals:** Evolve **7–8** · Migrate **3–4** · No Projects are multi-file today.

### 1.2 Content schema

[`ProjectSchema`](../packages/content-schema/src/pillar.ts): `id`, `category`, `skills`, ordered `milestones[]`, each wrapping a full **Challenge** (`starterCode: string`, single `runtime`, `checks`, `hints`, `authoring`).

Implications:

- No first-class `files` / folders / entrypoints.
- Milestone continuity is pedagogical only — source does **not** carry forward.
- Gate requires ≥2 milestones (`thin_project`) but does not require a working application surface.

### 1.3 Workspace & drafts

- UI: shared `ChallengeWorkspace` + CodeMirror (`EditorSurface`) — one buffer.
- Local drafts: `SavedDraft { challengeId, source: string }` in `LocalDraftRepository` ([`apps/web/src/features/workspace/persistence/LocalDraftRepository.ts`](../apps/web/src/features/workspace/persistence/LocalDraftRepository.ts)).
- Server `Draft` model: single `source` Text per `(userId, challengeId)` ([`packages/db/prisma/schema.prisma`](../packages/db/prisma/schema.prisma)).
- Projects catalog opens `challengeId` of first milestone; Next walks mode items — **not** a project workspace session.

### 1.4 Execution / Judgment / Submission

| Layer | Today | Constraint for V2 |
|-------|-------|-------------------|
| **Execution (Worker)** | Disposable Worker, capability lockdown | Fine for pure modules; no DOM preview |
| **Execution (DOM)** | Opaque-origin iframe, `sandbox=allow-scripts` (no `allow-same-origin`), default-deny CSP, single `eval` of one source string ([`domRunner.ts`](../packages/language-javascript/src/domRunner.ts)) | Must become multi-asset loader without weakening isolation |
| **Judgment** | Shared `packages/evaluators` Checks | Extend Check vocabulary; do not fork Judgment |
| **Submission** | Server re-runs in QuickJS WASM (+ optional minimal DOM prelude) | Must accept a file tree or deterministic bundle; clients still never submit XP |

Browser Run remains free of extra backend cost. Authenticated Submit may send larger payloads (file tree) but still one request.

### 1.5 Product gap vs docs

[`docs/05-project-progression.md`](05-project-progression.md) aspirational list (Todo, Memory Game, Local Notes, Small Full App) is largely unrealized. Current catalog proves functions, not applications.

---

## 2. Capability analysis (browser-first)

### 2.1 What we can do entirely in the browser

1. **Virtual filesystem** — in-memory `Map<path, { contents, language }>` persisted to `localStorage` / **OPFS** keyed by `projectId` (+ optional milestone snapshot).
2. **Multi-file editor UX** — CodeMirror 6 tabs or file tree; one active buffer; dirty tracking per path.
3. **HTML/CSS/JS preview** — inject into opaque iframe: HTML shell, `<style>` from CSS files, ESM scripts via **blob URLs** + **import map** (browser-native; see [HTML import maps](https://developer.mozilla.org/en-US/docs/Web/HTML/Element/script/type/importmap) pattern used by modern playgrounds).
4. **Relative ES imports** — rewrite `./foo.js` → virtual specifier → map to blob URL (same technique as DIY playgrounds / import-map blogs).
5. **Bare specifier allowlist** — optional CDN map (`esm.sh` / jsDelivr) behind explicit project `capabilities.network` origins — default **off**.
6. **Simulated backend** — `fetch` stub inside iframe that routes `/api/*` to pure JS handlers living in `server/*.js` files (still client-side; teaches request/response shapes without Node).
7. **Integration Checks** — after preview boot: probe DOM (`#receipt` text), call exported functions from entry module, assert mock API responses.
8. **Authoritative path** — server QuickJS loads VFS with a tiny multi-file resolver (or evaluates a server-built bundle of the same rewrite rules) and runs Checks; no remote container fleet.

### 2.2 What we should defer

| Capability | Why defer |
|------------|-----------|
| `npm install` / native Node APIs | Needs WebContainers or Nodebox; license + COOP/COEP + complexity |
| Real TCP servers / WebSockets between processes | Not required for teaching HTTP shapes |
| Full React/Vite toolchain as default | Sandpack Nodebox templates have commercial restrictions ([Sandpack FAQ](https://sandpack.codesandbox.io/docs/resources/faq)); vanilla first |
| Recording/camera / spoken interviews | Interview V2 |

### 2.3 Security posture (must preserve)

Current DOM host strengths to keep:

- Opaque origin (no `allow-same-origin`)
- Credentialless fetch; network allowlist per Runtime
- Storage/timers/Worker globals denied unless authored
- Disposable iframe per Run
- Server QuickJS without host bindings for XP

Multi-file preview must **not** grant same-origin access to the app shell. Prefer continuing `srcdoc` + blob modules inside the opaque document, or a `blob:` iframe URL that remains opaque to the parent.

---

## 3. Runtime comparison

| Option | Multi-file + preview | Node/npm | Licensing / cost | Isolation fit | Fit for CodeSchooler V1 |
|--------|----------------------|----------|------------------|---------------|-------------------------|
| **Extend our stack (VFS + import maps + opaque iframe)** | Yes (HTML/CSS/JS) | No (mock BE only) | Ours — $0 infra beyond current | Matches existing CSP model | **Primary recommendation** |
| **Sandpack (vanilla / static templates)** | Yes | No for allowed templates | Apache-2.0; **Nodebox/Vite/Next restricted commercially** ([FAQ](https://sandpack.codesandbox.io/docs/resources/faq)) | Iframe bundler; must still own Judgment | Optional accelerator for preview only |
| **WebContainers API** | Yes + real Node | Yes | **Commercial license for for-profit production** ([enterprise](https://webcontainers.io/enterprise)); free for OSS/prototypes | Requires COOP/COEP; powerful but heavy ([quickstart](https://webcontainers.io/guides/quickstart)) | Phase 3+ “Node projects” track |
| **Remote VMs / Firecracker** | Yes | Yes | High ops cost | Strong isolation | Rejected for cost/latency |

**Recommendation:** DIY VFS on our Execution hosts for Projects V2 Phase 1–2. Revisit Sandpack vanilla only if preview assembly cost dominates. Gate WebContainers behind an explicit product decision and license budget.

---

## 4. Recommended architecture

```
┌─────────────────────────────────────────────────────────────┐
│ Project Workspace (apps/web)                                │
│  FileTree · Tabs · Brief · PreviewPane · Run/Submit/Next    │
│  ProjectSession: { projectId, files, activePath, milestone }│
└───────────────┬─────────────────────────────┬───────────────┘
                │ Run (local)                 │ Submit (auth)
                ▼                             ▼
┌───────────────────────────┐   ┌─────────────────────────────┐
│ ProjectExecution          │   │ AuthoritativeEvaluation     │
│  - assemblePreview()      │   │  - receive files[]          │
│  - opaque iframe host     │   │  - QuickJS multi-file load  │
│  - mock /api router       │   │  - shared Judgment Checks   │
│  - Worker path for unit   │   │  - Progress / XP ledger     │
└───────────────┬───────────┘   └───────────────┬─────────────┘
                │ probes/logs                   │
                ▼                               ▼
           packages/evaluators (Judgment)  ← same Check semantics
```

### 4.1 Content model (proposed)

```yaml
# Conceptual — not implemented yet
id: js-project-tip-calculator
kind: application   # vs legacy: milestone-challenges
files:
  - path: index.html
    role: entry-html
    starter: |
      <!doctype html>...
  - path: styles.css
    role: stylesheet
  - path: src/calc.js
    role: module
  - path: src/main.js
    role: entry-module
  - path: src/api/mock.js
    role: mock-backend   # optional
milestones:
  - id: ...
    title: Validate inputs
    unlocks: [src/calc.js]          # or reveals checks only
    focus: [src/calc.js]
    checks:
      - { type: moduleExports, file: src/calc.js, name: calculateTotal, ... }
      - { type: previewDomText, selector: '#receipt', equals: '...' }
```

Legacy projects remain loadable as today’s milestone Challenges until migrated.

### 4.2 Draft / persistence model

| Scope | Key | Payload |
|-------|-----|---------|
| Project session (new) | `projectId` | `{ schemaVersion, files: Record<path, string>, activePath, updatedAt }` |
| Legacy challenge | `challengeId` | existing single `source` |

Migrate Prisma `Draft` later: either `source` JSON for projects or a `ProjectDraft` table. Anonymous merge must include project drafts without double-counting Learn drafts.

### 4.3 Check vocabulary (additive)

Keep existing `functionExists` / `functionReturns` for module unit Checks. Add:

- `fileExists` / `fileContains`
- `moduleExports` (load ESM graph in Worker or QuickJS)
- `previewDomText` / `previewDomExists` (DOM Execution probes — already partially supported via probes)
- `mockApiResponds` (integration against mock router)

No source-text exact match for completion.

### 4.4 Workspace design direction

- **One composition:** project brief + file tree + editor + preview (not a four-pillar dashboard).
- Preserve CodeMirror 6 (inline diagnostics, mobile keyboard).
- Preview pane uses existing Runtime dock geometry; add Refresh Preview.
- Milestones become **acceptance gates** on the shared tree (unlock files or enable Submit), not separate orphan buffers.
- Learn workspace unchanged.

---

## 5. Content disposition (detail)

### Evolve into applications (priority order)

1. **Tip Calculator** — pilot: `index.html` + `styles.css` + `src/calc.js` + `src/main.js`; milestones unlock validation → breakdown → receipt DOM.
2. **Form Builder** — multi-field form, CSS feedback states, error list.
3. **API Dashboard** — `src/api/mock.js` + `src/dashboard.js` + HTML; teaches simulated FE/BE without network.
4. **Task Board** / **Shopping Cart** / **Expense Tracker** — stateful UIs composed from modules.
5. **Click Counter** (+ Status Panel features) — first-week interactive app.

### Migrate into Learn

- **Status Panel** (if not merged) — DOM basics already covered in `dom-and-browser`.
- **Data Cache** milestones — align with `databases-and-data` / `performance` Learn modules.
- **Mini Test Harness** — align with `testing-fundamentals`.
- Optionally **Search Interface** function steps if the UI evolution is deferred.

Preserve challenge IDs when moving to Learn (same consolidation rules as Interview→Learn).

---

## 6. Phased MR roadmap

### Phase 0 — Spec lock (docs only)

- Accept this feasibility doc + content disposition list.
- No product code.

### Phase 1 — Platform spike (feature-flagged, one pilot)

| MR | Work | Acceptance |
|----|------|------------|
| P1 | VFS types + project draft schema (client) | Round-trip save/load file tree by `projectId` |
| P2 | Multi-file editor tabs (CodeMirror) behind flag | Open/edit/switch paths; Learn untouched |
| P3 | Preview assembler (HTML/CSS/JS + import map) in opaque iframe | Tip Calculator pilot renders receipt |
| P4 | Judgment: `moduleExports` + DOM probe Checks on VFS | Fixtures pass locally + QuickJS authority for pilot |
| P5 | Project workspace route `/projects/:projectId` (session) | Milestones gate Checks on shared tree |

**Exit:** One evolved Tip Calculator demo; CI green; Learn single-file path unchanged.

### Phase 2 — Content migration & model

| MR | Work |
|----|------|
| C1 | Author Tip Calculator + Form Builder as `kind: application` YAML |
| C2 | Migrate Status Panel / Data Cache / Test Harness → Learn |
| C3 | Evolve API Dashboard with mock backend files |
| C4 | Evolve Task Board, Cart, Expense Tracker |
| C5 | Prisma/project draft persistence + anonymous merge |

### Phase 3 — Depth (optional, separate decision)

- Sandpack vanilla preview adapter **or** licensed WebContainers for Node curriculum.
- npm allowlist, TypeScript transpile worker, component frameworks.
- True multiplayer / collaborative rooms (Interview adjacency).

---

## 7. Risks & mitigations

| Risk | Mitigation |
|------|------------|
| Import-map / blob complexity | Spike P3 early; limit to `.js` + CSS + HTML in Phase 1 |
| QuickJS multi-file parity drift | Shared assembler module used by browser + server |
| Draft payload size | Cap file count/bytes per project; OPFS for large trees |
| COOP/COEP if WebContainers later | Isolate on `/projects-node/*` origin or subdomain |
| Content freeze during platform work | Evolve one pilot; keep legacy ProjectSchema readable |
| Weakening DOM isolation | Forbid `allow-same-origin`; keep capability manifests |

---

## 8. Success criteria (when to call Projects “V2”)

1. Learner edits **≥2 source files** that import each other and sees a **live preview**.
2. Completing milestone N **keeps** files from milestone N−1.
3. At least **three** catalog projects are real applications (UI + logic modules), not function drills.
4. Authenticated completion still flows Execution → Judgment → Submission with server QuickJS authority.
5. Learn CI and single-file workspace remain green with no behavior change.

---

## 9. Locked decisions (approved 2026-12-12)

| Question | Decision |
|----------|----------|
| Initial pilot | Tip Calculator |
| Default runtime | Existing execution stack + virtual filesystem |
| WebContainers / Nodebox | Defer until genuine Node.js projects require them |
| Draft persistence | Versioned JSON initially, behind a storage abstraction |
| OPFS | Introduce when project size warrants it |
| Migrated challenge IDs | Preserve existing `js-project-*` IDs |
| External dependencies | Disabled by default |
| Learn execution | Unchanged |

Normative pilot spec: [`docs/23-projects-v2-spec.md`](23-projects-v2-spec.md).

---

## Sources

- Primary runtime comparison (cited): [`docs/research/browser-multi-file-runtimes.md`](research/browser-multi-file-runtimes.md)
- Internal: `docs/05`, `docs/12`, ADR 0001, `domRunner.ts`, `LocalDraftRepository.ts`, `ProjectSchema`, live YAML under `content/javascript/projects/`.
- [WebContainers commercial usage](https://webcontainers.io/enterprise)
- [WebContainers quickstart (COOP/COEP)](https://webcontainers.io/guides/quickstart)
- [Sandpack FAQ — Apache-2.0 vs Nodebox commercial limits](https://sandpack.codesandbox.io/docs/resources/faq)
- [Sandpack multi-file `files` API](https://sandpack.codesandbox.io/docs/getting-started/usage)
- MDN / HTML import maps (browser-native ESM resolution)
