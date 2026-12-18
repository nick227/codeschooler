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

QuickJS is **not** a full browser. Every application milestone is judged
twice — by browser Judgment (Worker / opaque iframe) and by the server's
QuickJS authority — against the same linked module graph, and the fixture
suites prove both hosts agree for every reference, previous-milestone and
authored fixture. Parity is claimed only for the subset below.

### Judgment DOM subset (QuickJS minimal DOM)

`packages/language-javascript/src/minimalDom.ts` provides:

- Elements and text nodes; a tolerant HTML parser for `innerHTML` (the harness
  mounts `index.html`'s `<body>` via `virtual:project`'s `bodyHtml()`).
- Attributes, `id`, `className`, `classList`, `dataset`, `hidden`, boolean
  attributes; form controls (`value`, `checked`, `disabled`, `selected`,
  `<select>` value), `form.reset()` and submit-on-click default actions.
- Tree mutation: `append`, `prepend`, `appendChild`, `insertBefore`, `remove`,
  `replaceChildren`, `cloneNode`.
- Selectors: tag, `#id`, `.class`, `[attr]`, `[attr=value]` (and `~= |= ^= $= *=`),
  `:checked`, `:disabled`, `:enabled`, `:first-child`, `:last-child`,
  descendant and child combinators, comma lists; `matches` and `closest`.
- Events with bubbling, `preventDefault`, `stopPropagation`, `new Event(type)`;
  listener options `once` and `signal` (an aborted signal removes the listener,
  on elements and `document`; docs/37 MR 4a).

### Simulated backend (`virtual:server`)

`packages/project-runtime/src/virtualServer.ts` is an in-browser,
Express-shaped HTTP simulation — **not Node.js**. It provides `createServer()`
with `use` / `get` / `post` / `put` / `patch` / `delete`, path parameters,
query strings, JSON bodies, middleware with `next()`, `req.get(header)`,
`res.status / set / json / send / end / sendStatus`, standard status text, and
404 / 500 handling. The client's `fetch` is routed to the connected app with
simulated latency and honours `init.signal`: a request aborted before dispatch
never reaches the app, and a pending one rejects with the signal's reason
(`AbortError` by default); `request(app, method, url, body, headers)` lets checks call
routes directly. Absolute URLs are rejected, server `console` output is
prefixed `[server]`, and data lives in memory for the life of the preview.
Client code cannot import `/server/**`; server code cannot import client code.

### Limitations

| Limitation | Behavior |
|------------|----------|
| No layout, CSSOM, focus management, navigation or timers in Judgment | Visual behavior is verified in the real opaque preview by `e2e/project-apps.spec.ts` (Chromium + Firefox), not by checks |
| Quoted attribute selector values containing spaces (`[aria-label="Edit Dune"]`) | Unsupported selector error; checks match `getAttribute` instead |
| No bare npm / network imports | Linker rejects non-relative specifiers |
| No `export *` / re-export from a path | Rejected with a clear ModuleResolutionError; import, then export |
| `virtual:server` is not Node | No filesystem, sockets, streams, real crypto or persistence across reloads; password hashing in the Authentication app is an explicitly labelled teaching stand-in |
| Authenticated Submit sends `projectFiles` | Server validates paths/sizes, re-links and re-evaluates; client `source` and results are never trusted |

Any Check or preview behavior outside this subset requires an explicit
follow-up decision before expanding.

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
