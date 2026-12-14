# 26 — Projects workspace UX redesign

Date: 2026-12-13 (America/Chicago). Status: **UX01 approved; UX02–UX07 implemented and accepted on the isolated branch. Ready for integration review; not merged.**

Branch: `projects/ux-redesign`. Worktree: `/home/administrator/web/codeschooler-projects-ux`.
Baseline: `a7e54f59fec0e38f7b230001875a0d2c1936f724`.

## Scope and isolation

This initiative improves how learners understand, edit and run the ten Projects V2 applications. It preserves the curriculum, cumulative progress, runtime, authoritative evaluation and persistence contracts. UX01 changes documentation and review artifacts only. The main checkout contains concurrent uncommitted Interview changes; none were copied, staged or altered. No merge into main is planned during concurrent development.

Implementation is limited to `apps/web/src/features/projects-v2/`, `apps/web/src/styles/project-workspace.css`, Projects-specific tests and this documentation. The two-column Projects catalog stays unchanged. Interview, shared question components, session/speech infrastructure, shared coding workspace, SDK, evaluators, API contracts, database schemas, global styles and catalog infrastructure are outside the implementation boundary. Read-only inspection of shared layout and resizing clarified constraints.

## Review artifacts and method

- [Interactive design wireframe](projects-ux/wireframe.html): open locally in a browser. It demonstrates file navigation, linked paths, expanded panels, responsive views and failure placement. It is a design artifact, not a working editor, app or evaluator.
- [Desktop proposal](projects-ux/assets/proposal-chromium-1440.png), [tablet proposal](projects-ux/assets/proposal-chromium-1024.png), [phone proposal](projects-ux/assets/proposal-chromium-390.png), [file drawer](projects-ux/assets/proposal-chromium-files.png).
- [Current Shopping Cart](projects-ux/assets/chrome-shopping-cart-1440.png), [current CRUD Application](projects-ux/assets/chrome-crud-app-1440.png), [current API Dashboard](projects-ux/assets/chrome-http-toolkit-1440.png).
- [Firefox CRUD at 1280](projects-ux/assets/firefox-crud-app-1280.png), [Firefox API Dashboard at 390](projects-ux/assets/firefox-http-toolkit-390.png), [Shopping Cart at 1024](projects-ux/assets/chromium-shopping-cart-1024.png).
- [All screenshot evidence](projects-ux/gallery.html), [browser measurements](projects-ux/measurements.json), [Chrome measurements](projects-ux/measurements-chrome.json), [all 45 milestone instructions, requirements and focus paths](projects-ux/content-inventory.json).

Screenshots use the actual committed workspace and learner-safe API projections produced by the existing fixture generator. Authentication is anonymous; telemetry is stubbed. All ten applications were captured at 1440×900. Shopping Cart, CRUD and API Dashboard were also captured at 1280×800, 1024×768 and 390×844, in Chromium, Chrome and Firefox. Full-page screenshots intentionally show content extending below the viewport; they are not evidence that actions fit above the fold. Images were visually inspected, including a contact sheet of all ten applications and full-size representative desktop, narrow and phone images. Browser geometry measurements corroborate the visual findings.

These are starter-state captures, not completed applications. Empty output, loading messages or incomplete interactions may be expected starter behavior. The separate existing solved-app tests exercise the finished apps. API stubs do not prove real account synchronization, live submission authority or production deployment. The final UX07 record below distinguishes browser, service and integration coverage.

## Audit findings

| Priority | Observation and evidence | Learner impact | Proposed response |
| --- | --- | --- | --- |
| P0 | Four columns reserve guide 300px + files 210px + preview 420px + three 6px dividers. Shopping Cart editor measures ~476px at 1440, 320px at 1280, ~280px at 1024. | Long source lines are clipped; small screens allocate disproportionate room to supporting UI. | Three primary regions; Files is a collapsible editor drawer. Budget editor space first. |
| P0 | The action row needs at least 356px in Chromium; Firefox measurement reaches 372px at 1280/1024. Its 320/280px container clips Next. | The learner cannot reliably see the next action. | A workspace-wide action bar independent of the editor width. |
| P0 | CSS hides the file pane below 1100px without a Files trigger. Mobile initially selects Code. | Unopened files and file/folder management become inaccessible through the explorer. | Keep an explicit Files button at every width. |
| P1 | Vertical milestone list, progress bar, guide tabs and repeated milestone labels precede the actual objective. In Shopping Cart the guide objective begins around y=420. | Learners must scan navigation before understanding the current task. | Compact horizontal milestone navigation, then the active objective at the top of the guide. |
| P1 | The 150px console remains open with only “Starting app…”; actions fall below the 900px viewport in dense starter captures. | Empty output consumes editor height, while primary actions require page scrolling. | Collapsed output summary by default; visible action bar and bounded region scrolling. |
| P1 | `RichText` formats backticks, but inline paths are not actionable. Separate focus-path buttons work. | Learners must find a second control to open the file named in an instruction. | Resolve existing VFS paths into file links; retain focus-file shortcuts near the objective. |
| P1 | Results live at the bottom of the Milestone guide tab; hints live in another tab. | Submitting while viewing hints or a mobile preview can leave feedback out of view. | Persistent result summary, expandable result details and a visible failure count in all views. Preserve full teaching feedback. |
| P1 | Preview “Live” reports frame readiness, not whether it includes the latest source. Auto-refresh waits 900ms. | A learner may assume an older running app reflects their latest edits. | Distinguish starting, up-to-date, changes-not-run and error states using local source/run identity. |
| P1 | Preview toolbar crowds status, simulated-server badge, Auto-refresh and Reload into one line. | Dense backend apps have less legible controls. | Stable header plus wrapping controls; simulation explanation remains available. |
| P2 | Tiny type badges, FOCUS tags and modified dots compete with filenames. | Meaning depends on miniature labels and color. | Emphasize filename and current-milestone grouping; accessible status text and full paths. |
| P2 | `modifiedPaths` compares against starter content; it does not track unsaved persistence. | A saved file can still show a dot that appears to mean unsaved. | Preserve changed-from-starter indication, separately label actual save/sync status. Never claim “unsaved” from this set. |
| P2 | Resizers already support keyboard arrows and persistence, but panels cannot collapse or expand. | Learners cannot temporarily prioritize code or preview without repeated dragging. | Reversible collapse and expand controls; preserve stored sizes when restoring. |

### All ten applications

The shell findings above apply to every application. The curriculum inventory was reviewed across every milestone; the initial milestone of every app was reviewed visually.

| Application | Milestones | Specific review finding / design obligation | Screenshot |
| --- | ---: | --- | --- |
| Tip Calculator | 5 | Final milestone spans HTML, calculation, receipt and main files. Show every focus file without requiring a persistent explorer column. | [Current](projects-ux/assets/chromium-tip-calculator-1440.png) |
| Click Counter | 4 | Compact preview has considerable unused space; allow learners to give it back to the editor. Preserve step/limit controls. | [Current](projects-ux/assets/chromium-click-counter-1440.png) |
| Form Builder | 4 | JSON schema is first-class learning material. File links must support JSON as well as JS, with existing diagnostics. | [Current](projects-ux/assets/chromium-form-builder-1440.png) |
| Search Interface | 4 | Data, filtering, formatting and view modules are distinct. Retain access to non-focus data files and multi-file tabs. | [Current](projects-ux/assets/chromium-filtered-list-1440.png) |
| Task Board | 5 | Three preview lanes need room to inspect add/move behavior. Expanded preview must preserve running state, including persistence demonstrations. | [Current](projects-ux/assets/chromium-task-board-1440.png) |
| Shopping Cart | 4 | Ten files compete with detailed immutable-cart rules; products and cart totals extend vertically. Four focus files in the final milestone. | [Current](projects-ux/assets/chromium-shopping-cart-1440.png) |
| Expense Tracker | 4 | Category summary and entry form share preview space. Keep persistence and delete behavior unchanged when collapsing panels. | [Current](projects-ux/assets/chromium-expense-tracker-1440.png) |
| API Dashboard | 5 | `client/`, `server/`, `shared/` boundaries matter pedagogically. First instruction explicitly asks learners to inspect request logs. Surface console access next to that instruction; logs are useful even without errors. | [Current](projects-ux/assets/chromium-http-toolkit-1440.png) |
| Authentication App | 5 | Long sign-in/registration preview requires independent scrolling. Preserve the educational simulation banner and fictional credential guidance. | [Current](projects-ux/assets/chromium-auth-app-1440.png) |
| CRUD Application | 5 | Validation rules are dense; server and client milestones target different folders. Keep all validation requirements readable and distinguish file paths in tabs. | [Current](projects-ux/assets/chromium-crud-app-1440.png) |

### Representative deep dives

**Shopping Cart:** Put “Add to Cart” above the unchanged instruction and the `/js/cart.js` link. Link `data/products.json` as a reference, without presenting it as a file requiring changes. Requirements remain visible and retain the immutable-array rule. Later milestones show all relevant paths, including `/index.html`. Preview totals remain reachable through independent scrolling; the design must not restyle the learner's app itself.

**CRUD Application:** Keep all four validation requirements, including trim behavior, 100-character limit, optional year range, status values and complete error collection. The focused file is `/shared/books.js`, then `/server/app.js`, then `/client/main.js`; navigation should make these transitions clear without changing curriculum. Expanding or hiding the preview must not recreate the iframe and reset the simulated database. Reload retains its existing reset behavior and explanation.

**API Dashboard:** Retain the authored client/server/shared explanation. `methodIntent` and status-class code need more horizontal space. An accessible Console link and output count should support the explicit “Run the app: the console shows each request” instruction. Keep server-origin labels, simulation notices and error output. Changing panel visibility must neither trigger new HTTP requests nor rerun the simulated application.

## Proposed design

### Direction and visual language

A learner's task is the organizing element: **objective → relevant files → edit → run → submit → next**. This relationship is the signature of the workspace, rather than decorative styling.

Reuse existing tokens: paper `#fbfcf9`, ink `#182128`, blueprint `#3157b7`, spruce `#116b57`, copper `#a8462b`, rule `#d9e0e2`. Use Recursive sparingly for the project/objective headings, Atkinson Hyperlegible for guidance and controls, IBM Plex Mono for code and paths. Target 16px instructional body, 14px utility text and 14–15px editor code; avoid 9–10px meaning-bearing labels. Wireframe uses these font stacks with system fallbacks when opened locally; production reuses the already bundled fonts.

Use an 8px spacing rhythm, 16–24px content insets, aligned rectangular regions, thin boundaries only where useful, consistent 40px desktop / 44px touch targets, and equal-width Run / Submit / Next buttons. Active blue, successful green and error copper always have accompanying text. No gradients, decorative cards or new global tokens.

Alternatives considered: retaining four independently resizable columns fails the editor-width goal; moving the entire guide into a drawer hides teaching by default. Recommend three regions with optional file navigation inside the editor. At medium widths, retain guide + a Code/Preview switch instead of shrinking three panes beyond usability.

### Geometry

```text
Projects / project title                         Save status  Expand workspace  More
Milestone 1 of 4   [1 Add to Cart]  [2 Price the Cart]  [3…]  [4…]
┌─ Guide ────────────┬─ Files ▾ / file tabs ──────────────┬─ Preview ──────────┐
│ Objective          │                                  │ Status / controls  │
│ Hint/project links │               Editor             │                    │
│ Instructions       │                                  │ Running app        │
│ Relevant files     │                                  │                    │
│ Requirements       ├─ Results (count) / Console (count)┤                    │
│ Teaching help      │ Expandable feedback and output   │                    │
└────────────────────┴──────────────────────────────────┴────────────────────┘
Save / execution feedback                                [Run] [Submit] [Next]
```

At ~1440px viewport, the proposed default uses guide 320px, preview 380px, and approximately 710–724px for the editor depending on divider allocation, versus ~476px now. Exact values are implementation acceptance targets, not fixed mandatory widths. Existing saved guide/preview widths take priority; if they cannot fit, adapt the view rather than overwrite preferences. File drawer defaults closed. It may be pinned inside the editor only when sufficient editor width remains (target ≥480px); otherwise it overlays the editor and can be dismissed with Escape. No permanently narrow fourth primary column.

Use actual available workspace width (container observation/query), not only viewport breakpoints: shared width preferences can leave less room than the browser width suggests. Illustrative thresholds: ≥1250px three regions; 700–1249px guide plus Code/Preview; <700px Guide/Code/Preview views. Fit is the final criterion. Provide explicit restore controls for any collapsed region. Region scrolling must keep the action bar available at 768px and 900px heights and under zoom.

The wireframe approximates these modes using media queries; production must also handle a narrowed outer shell. It omits the unchanged global navigation to concentrate review on workspace geometry. Reserve that navigation's actual height during implementation acceptance.

### Milestones and teaching

Horizontal milestone navigation retains titles, current position, completion indicators, existing selection behavior and deep links. Use overflow scrolling with an obvious “All milestones” control at narrow widths; do not truncate the active objective. Selecting a milestone changes only the same controller selection as today, keeping cumulative files. Do not add locks or alter progression rules.

Instructions are rendered from existing authored text. Preserve paragraph order, code references, requirements, hints, explanations and worked solutions. Do not mechanically invent steps by splitting prose: keep authored requirements as actionable items and use generic workflow labels only where needed. Active objective and requirements are open by default. “Hints & worked solution” and “Project” remain prominent links near the objective, even when the corresponding section is below the fold. Hint requests retain the existing ladder and worked-solution confirmation; opening a panel must not request a hint.

Resolve inline file references against the current VFS, normalizing a leading slash. Open an existing matching file with `controller.openPath`; leave function names and unresolved/ambiguous references as formatted code. Folder references may reveal the corresponding explorer folder, not create a file. Mark focus files separately from reference files. If a learner renames/deletes a referenced file, show its unavailable state and keep recovery reachable; never silently recreate it.

### File navigation and editing

Files control exposes current-milestone files first, then the full folder tree. Preserve create/rename/delete for files and folders, per-file reset, starter-path restrictions, reserved paths, inline validation, deletion confirmation and recovery. Use visible row menus on touch and keyboard focus; the filename stays dominant. Retain tabs, horizontal tab scrolling, close behavior and active-file identity. Duplicate basenames need path context. Preserve modified-from-starter markers and existing save/sync status; true pending-save indicators require evidence from persistence state, not a renamed modified marker.

Keep CodeMirror mounted while panels hide, restoring focus, cursor, selection and editor history. Opening an instruction file on phone switches to Code and focuses its tab/editor. A collapsing drawer returns focus to Files. Avoid a new keyboard shortcut that collides with existing Run and Submit shortcuts.

### Execution, preview and output

Run / Submit / Next remain the primary labels, with existing checking/completed states and final Finish behavior. Submit keeps the existing authoritative submission path and sends the same project files. A workspace-wide action bar stays present while the learner views Guide or Preview, with keyboard shortcut help available but not competing for width.

Collapsed Console and Results show counts and meaningful summaries. On a new failed Submit, reveal results with existing check labels and full teaching feedback, announce the summary, and expose a visible “View results” affordance in other views. Preserve focus unless the learner explicitly follows the result link. Successful results may collapse after acknowledgment; never erase them on panel toggles. Runtime errors reveal or flag Console; ordinary server requests increment its count without repeatedly reopening it. Clear retains its existing behavior. Diagnostics retain path, line and column and can link to the editor.

Preview controls expose Auto-refresh, Reload and Expand. Model “Starting”, “Up to date”, “Changes not run” and “Error — view console” from existing local preview/source state; no new backend requests. Panel toggles and resizes do not run code, reload the iframe, clear the simulated backend or change the run token. Reload and Run retain their existing semantics. Preserve opaque-origin sandbox flags, message source/token checks and referrer policy. The simulation label and reset explanation remain accessible.

### Preferences, expansion and accessibility

Read existing `code-trainer:pane:project-guide`, `project-files`, `project-preview`, `project-console` sizes. Preserve their stored values when temporarily adapting a narrow layout. Store new Projects-only collapse/pin preferences under a versioned Projects UX key; unavailable or corrupt storage falls back safely. Do not store panel settings in drafts or send network requests. Expanded-editor/preview mode is temporary and restores prior geometry on exit.

The shared shell currently uses `--screen-width: 99%` and `--screen-max-width: 1600px`; it can constrain children. Do not overwrite these values or change shared styles. An optional Projects-scoped full-viewport workspace layer can be evaluated after approval: explicit entry, obvious “Exit expanded workspace”, Escape exit, focus restoration and no remount of editor/iframe. If shared shell changes prove necessary, document and defer that enhancement for coordinated integration; normal workspace improvements must not depend on it. The wireframe demonstrates the optional overlay, not an approved default.

Keyboard requirements: reachable panel toggles and file actions; tablists with roving focus and arrow/Home/End behavior; selected states associated with tabpanels; focus-visible styling; separators with name, orientation, min/max/current values and arrow resizing; restored focus when hiding content; no hidden focus targets or keyboard trap. Announce errors/save states without noisy per-keystroke updates. At 200% zoom and 390px width, all file operations, teaching material and actions remain reachable. Reduced motion is respected. Do not modify the shared resize hook; any missing accessibility attributes belong in the Projects-specific wrapper.

## Delivery and acceptance plan

Each MR is an independently testable commit on this branch. UX01 was approved before implementation; no merge into main has been performed.

| MR | Deliverable | Acceptance evidence |
| --- | --- | --- |
| UX01 | Audit, current screenshots, wireframes and decisions | This document, 45-milestone inventory, browser evidence and reviewable proposal |
| UX02 | Three-region geometry, compact milestone header, collapse/expand | Screenshots at 1440/1280/1024/390; objective visible immediately; wider editor; no clipped action row; milestone/deep-link behavior unchanged |
| UX03 | Editor-owned file drawer, focus navigation and tabs | All file/folder operations by pointer and keyboard; duplicate basenames; absent/renamed path handling; focus links; tab/modified-state preservation |
| UX04 | Instructional presentation and teaching assistance | Compare every authored instruction/requirement to inventory; all hints/explanations/worked solutions reachable; unchanged request sequence and confirmation |
| UX05 | Action bar, preview state, console/results | Failed and passed Submit; runtime/compile errors; useful server logs; Auto-refresh off; latest-source status; unchanged submission payloads and runtime isolation |
| UX06 | Responsive behavior and persisted panel preferences | Keyboard-only walkthrough; 200% zoom; old preference migration; extreme sizes; storage failures; collapse/expand/reload restores; zero requests from visual actions |
| UX07 | Comprehensive visual and functional acceptance | Chrome and Firefox screenshots plus automated and live-stack checks below; coordinated integration review |

### Regression matrix for UX07

- All ten applications: starter and solved previews, every milestone selected, cumulative files/progress preserved; emphasize Shopping Cart promo/quantity changes, CRUD create/search/update/delete and API Dashboard incidents.
- Multi-file edit, relative imports, JSON/HTML/CSS, create/rename/delete folder and file, tabs, diagnostics, reset file/project, restore recovery, reload persistence.
- Anonymous local draft; authenticated draft save/reload; offline/error state; anonymous-to-account migration; revision and conflict recovery on a disposable live test account. Do not infer these from API stubs.
- Run, Submit failure/success, Next and final completion; authoritative server submission and unchanged evaluation contracts. Curriculum/content gate remains unchanged.
- Sandbox isolation and hostile learner cases; preview state survives collapse/expand/resize; simulated backend preserved across visual changes and reset by existing Run/Reload behavior only.
- Chrome and Firefox at 1440×900, 1280×800, 1024×768, 390×844 and a wide 1920px view; default and custom outer widths, stored pane extremes, 200% zoom, keyboard and touch. Review actual images, not only assertions.
- Count network calls around each visual-only interaction: no new calls to hints, attempts, project drafts, challenges or project endpoints beyond already scheduled background work.
- Existing Projects catalog remains two-column at its established desktop breakpoint; shared Learn/Interview files stay outside the diff.

## Approved design decision

The user approved UX02–UX07, including the three-region direction, editor-owned file drawer, visible teaching/requirements, horizontal milestone navigation and workspace-wide Run / Submit / Next bar. Workspace expansion is opt-in. The requested refinements are recorded below; no further routine design approval was requested.

## UX01 verification record

- **32/32 existing tests passed** (1.2 minutes): `project-workspace.spec.ts`, `project-apps.spec.ts`, `project-security.spec.ts`, using the repository's Chromium and Firefox projects. This includes ten solved applications in each browser, file management/recovery, local persistence, diagnostics, submission flow and sandbox tests. No test expectations were changed.
- **57 current-workspace screenshots**: 19 each in Chrome 159.0.8154.58, Chromium 151.0.7922.34 and Firefox 153.0. Versions are recorded from the browser processes, not inferred from device presets.
- **Eight proposal screenshots**: desktop, tablet, phone and file-drawer views in Chromium and Firefox. Visual review caught overlapping milestone labels on phone; the design artifact now keeps horizontal items from shrinking.
- Chrome system installation required unavailable sudo access. A Google Chrome package was downloaded and extracted into `/tmp/projects-ux-chrome` instead; no system installation or repository dependency changes were required.
- This is baseline and design validation. At this checkpoint, redesigned-workspace acceptance, live authenticated persistence and real-backend authority were future UX07 work; see the final acceptance record below.

Reproduction from the dedicated worktree:

```sh
pnpm install --frozen-lockfile --offline
pnpm --filter @code-trainer/db exec prisma generate
pnpm --filter web exec vite --host 127.0.0.1 --port 5178
# In a separate terminal, with the server running:
node docs/projects-ux/capture.mjs
CHROME_EXECUTABLE=/path/to/chrome node docs/projects-ux/capture.mjs
node docs/projects-ux/capture-wireframe.mjs
PLAYWRIGHT_BASE_URL=http://127.0.0.1:5178 pnpm --filter web exec playwright test e2e/project-workspace.spec.ts e2e/project-apps.spec.ts e2e/project-security.spec.ts --reporter=list
```

The generator uses installed Playwright browsers; the Chrome executable is optional and must be supplied explicitly. Prisma generation creates local client artifacts only; no schema or database operation is performed. Capture scripts are review utilities under docs and do not modify application behavior.

## Implementation log

UX01 approved for UX02–UX07 with refinements: preserve existing tabs/drafts, open focus files only for fresh workspaces, keep hints direct, collapse every secondary panel, preserve mounted editor/preview state, and maintain outer width. No further routine design approval is required.

### UX02 — geometry and navigation

Three primary regions replace the permanent file column. Horizontal milestones adapt to a labeled selector in constrained containers. Files is an editor-owned drawer. The workspace-wide action bar stays visible at desktop and phone sizes. Guide/preview collapse and temporary expansion use CSS visibility rather than remounting stateful surfaces; optional full-workspace expansion is Projects-only. No shared styles or shell width variables changed. Chrome screenshots at 1440, 1280, 1024 and 390 were inspected: the editor is approximately 714px at 1440, and all three actions fit on phone. Typecheck passed; existing workspace browser scenarios were adapted to the explicit Files control.

### UX03 — focused files and editor tabs

Fresh workspace snapshots open only the selected milestone's existing focus files, falling back to authored defaults. Local and reconciled account drafts retain their own tabs and active file. The drawer groups milestone files above the complete management tree. Removed redundant type badges; duplicate tab basenames show paths. Changed-file dots explicitly mean “changed from starter”, independently of save status. A browser regression covers fresh milestone deep links versus returning learner tabs; existing management/recovery scenarios remain in place.

### UX04 — instructional presentation

The active objective stays above direct Milestone / Hints & solution / Project tabs. Instructions and requirements now use readable typography and intentional spacing; the authored text is unchanged. Exact existing file references open the file and switch a phone to Code. Missing focus files are visibly unavailable. Hint text, explanations and worked-solution confirmation remain intact. Opening the hints tab makes no request. Keyboard tab navigation uses roving focus; a browser scenario verifies phone file links and the explicit four-step hint/reveal sequence.

### UX05 — execution, preview and output

Console and results are collapsed by default and accessible beside Run / Submit / Next in every view. New submission feedback opens a bounded output overlay without changing pane geometry or the selected guide tab. Closing it retains failure counts and feedback. Runtime errors expose console output; ordinary logs remain discoverable by count. The preview distinguishes up-to-date source from unrun edits using local file snapshots. Simulation controls and opaque iframe behavior remain unchanged. Typecheck passed; the browser regression verifies failure visibility while Hints is selected, unchanged editor bounds, and stale/current preview status.

### UX06 — responsive layout, accessibility and preferences

Available container width and saved guide/preview sizes determine three-region, guide-plus-editor/preview, or single-view layout. A narrow outer shell remains narrow; expanded workspace does not change its width variables. Stored panel widths survive temporary responsive adaptation. A versioned Projects-only preference stores Files and guide/preview visibility, safely ignoring corrupt or unavailable storage. Guide, preview and the file drawer remain reversible. Existing resize keys and keyboard resize behavior remain, with complete separator values.

Keyboard tablists use roving focus and arrow/Home/End activation, skipping hidden options. Escape closes drawers/output and restores the originating control, then exits expanded panels/workspace. Expanded workspace makes the surrounding shell inert without reparenting the editor or iframe. Touch file actions remain visible; reduced motion is honored. Tests cover mounted editor identity, selection/undo, unchanged draft snapshots, retained preview form values, unchanged simulated CRUD data, and no backend requests from visual-only controls. Viewport checks cover 390, 720×450 (equivalent layout space to 200% zoom at 1440×900), 1024, 1280, 1440 and 1920 pixels.

UX06 validation found and fixed root-selector mistakes in responsive Guide/Preview switching. The undo regression initially compared `innerText` to `textContent`; using rendered text confirmed history is retained. At 720px the unchanged global navigation itself overflows horizontally (“Save progress”); the Projects workspace and primary actions fit. This shared-shell defect is outside the concurrent-development boundary and is deferred for coordinated integration. Acceptance therefore measures workspace overflow separately from the global header, rather than masking it with a global style change.

### UX07 — final acceptance and review

[Representative before-and-after comparison](projects-ux/review.html) · [All final screenshots](projects-ux/after/gallery.html).

The final capture set contains **128 screenshots** from Chrome 159.0.8154.58 and Firefox 153.0. All ten applications were reviewed at 1440×900, 1024×768 and 390×844, including each phone's Guide and Preview views. Shopping Cart, CRUD and API Dashboard also have 1280×800 and 1920×1080 captures. Separate captures show Files, failed results, focused editing, the optional expanded workspace and a 60% outer application width. Images were inspected directly and in contact sheets, alongside browser geometry measurements. Starter preview empty/loading/404 states are authored incomplete-app behavior; finished app functionality is covered separately by solved-app scenarios.

| Default viewport | Editor before | Editor after | Outcome |
| --- | ---: | ---: | --- |
| 1440px | ~476px | ~712px | About 50% more editor width; three visible regions |
| 1280px | 320px | ~553px | Next no longer clips |
| 1024px | ~280px | ~686px | Guide + Code/Preview switch; full Files access |
| 390px | ~384px | ~384px | Single-view editing; Files, guidance, preview and all actions remain reachable |

Measurements: [Chrome](projects-ux/after/measurements-chrome.json), [Firefox](projects-ux/after/measurements.json). The console no longer consumes 150px of editor height when idle. The primary actions are within the viewport at all tested sizes. No outer-width token was changed.

#### Functional results

| Check | Result | What it establishes |
| --- | --- | --- |
| Chrome + Firefox Projects acceptance | **58 passed** | Ten solved apps per browser; all 45 authored milestones checked for exact instructions/requirements; cumulative files unchanged; workspace, sandbox, responsive and account-draft UI scenarios |
| Visual controls / keyboard resizing | **Passed in both browsers; zero additional backend requests** | Guide/preview collapse, editor/preview/workspace expansion, Files, output, guide tabs and keyboard resizing preserve source/draft state without refetching, saving or submitting |
| Authenticated UI visual controls | **Zero draft writes and zero attempt submissions** | Returning account tabs survive; no writes after exceeding the existing 3-second debounce; API responses are stubbed |
| Web unit suite | **40 passed** | Includes six draft-sync tests for migration, debounce, account adoption, conflicts and offline retention |
| Project runtime | **18 passed** | Existing VFS, imports/linker, preview, simulated backend and local draft behavior |
| Application content audit | **5 passed** | Ten structurally valid application projects; teaching/focus-file constraints unchanged |
| Server draft + authority tests | **10 passed** | Actual local database draft create/update/version conflict validation; QuickJS authority, payload validation, sandbox isolation and deadline enforcement |
| Existing Projects catalog regression | **1 passed** | Restored two-column catalog preserved |
| Web typecheck, scoped ESLint, production build | **Passed** | No dependency, lockfile or shared infrastructure edits; build retains the existing large-chunk advisory |

The first server-test attempt lacked `DATABASE_URL` in the isolated worktree. It was rerun successfully against the existing local test database using the original checkout's environment, without copying credentials, migrating schemas or changing configuration. Sandbox tests were updated only for the new “Up to date” label and explicit Console opening; all hostile-code assertions remain unchanged. Responsive selector errors found during implementation were fixed and rechecked. Output lists, results and worked solutions have keyboard-focusable scroll regions. A final CSS adjustment keeps a hidden editor's file-drawer resize handle hidden as well.

Visual interactions retain the original editor DOM, selection, undo history, draft snapshot and preview iframe. A solved CRUD scenario adds a book, changes panel visibility and viewport size, and verifies that the simulated server still contains the book. Hint requests still happen only through explicit hint controls; full reveal requires the existing confirmation. No curriculum, runtime package, evaluator, API, SDK, schema or progress contract was changed.

#### Scope and integration review

Reviewed against local `main` at **`9e71155`** (Claude's Interview V2 and subsequent AI Coach specification), including Interview route imports, shared catalog footer addition, global CSS import, SDK/type changes and test configuration. A final fetch confirmed `origin/main` also at `9e71155`; both refs advanced from `7aa69f4` during the review. The Projects branch remains based on `a7e54f5` and has not been rebased or merged.

- No changed-file overlap between this initiative and main's changes since the common base. Main's checkout was clean when inspected.
- Non-mutating `git merge-tree` inspection found no textual conflict markers. No index, branch or main-worktree changes were made by that inspection.
- Production edits are confined to Projects V2 components/controller presentation state and `project-workspace.css`. Test edits are confined to the three Projects specs. Capture/config/report artifacts live under `docs/projects-ux/` and this document.
- Claude's shared `CatalogLayout` change adds an optional footer; Projects does not supply it. Interview styles that address the outer shell are guarded by `:has(.interview-page)`. Projects uses its own root class and does not import Interview components.
- The two documents numbered 26 have different filenames (`26-projects-ux-redesign.md` and Claude's `26-interview-v2-release.md`); the user-requested Projects path is retained.

**Readiness:** ready for coordinated integration review, with no known Projects acceptance blockers or textual conflicts. The combined main-plus-Projects runtime has not been executed, because the branches remain separate pending review. After approval, perform the integration and rerun the focused Projects/Interview smoke checks on the combined tree. Do not treat a clean textual merge check as combined-runtime acceptance.

#### Remaining limitations

1. The existing global navigation overflows near 720px. The Projects workspace itself fits; changing shared shell styles is deferred to coordinated integration.
2. The 200% zoom layout was checked using equivalent 720×450 viewport space. Native browser zoom UI, screen-reader narration and physical touch devices were not separately exercised.
3. Authenticated browser flows use API stubs, complemented by real local-database draft tests and server authority tests. A deployed end-to-end sign-in/sync/submission run remains an integration check.
4. Escape is handled by the host workspace; keystrokes inside the opaque learner iframe cannot be intercepted without changing the sandbox/runtime. Visible restore/exit controls remain available.
5. The production build reports the existing large-chunk advisory; bundle splitting is outside this UX initiative.

#### Commit sequence

| MR | Commit | Result |
| --- | --- | --- |
| UX01 | `a2a4d98` | Audit and design proposal |
| UX02 | `a148064` | Three-region geometry and milestone navigation |
| UX03 | `3fd8575` | Focused fresh-workspace files and simplified navigation |
| UX04 | `9e895ef` | Teaching presentation and file-reference links |
| UX05 | `d5e3b32` | Execution feedback and preview/source status |
| UX06 | `cbdc5ba` | Responsive preferences, state retention and keyboard access |
| UX07 | Final acceptance commit containing this record | Browser evidence, regression coverage and integration review |

Final acceptance uses the production build on port 5179 to exclude development hot reloads. Screenshot capture utilities use the isolated development server on port 5178. Reproduction:

```sh
pnpm --filter web build
# Run in a separate terminal:
pnpm --filter web exec vite preview --host 127.0.0.1 --port 5179
# Then:
PLAYWRIGHT_BASE_URL=http://127.0.0.1:5179 CHROME_EXECUTABLE=/path/to/chrome pnpm --filter web exec playwright test --config ../../docs/projects-ux/playwright.acceptance.config.mjs
PROJECT_UX_OUTPUT=docs/projects-ux/after PROJECT_UX_ALL_SIZES=1 CHROME_EXECUTABLE=/path/to/chrome node docs/projects-ux/capture.mjs
PROJECT_UX_OUTPUT=docs/projects-ux/after PROJECT_UX_ALL_SIZES=1 PROJECT_UX_BROWSER=firefox node docs/projects-ux/capture.mjs
PROJECT_UX_OUTPUT=docs/projects-ux/after PROJECT_UX_PANELS=1 CHROME_EXECUTABLE=/path/to/chrome node docs/projects-ux/capture.mjs
PROJECT_UX_OUTPUT=docs/projects-ux/after PROJECT_UX_PANELS=1 PROJECT_UX_BROWSER=firefox node docs/projects-ux/capture.mjs
CHROME_EXECUTABLE=/path/to/chrome node docs/projects-ux/capture-states.mjs
```

## Post-merge integration validation — December 13, 2026

UX01–UX07 are pushed. Current main already includes them through merge `1cac21f`; validation targets `c08106a` in a separate worktree. Remote CI is green, but broader real-HTTP acceptance found two existing final-milestone authority failures (43/45 passed), tracked in [issue #9](https://github.com/nick227/codeschooler/issues/9). See the [integration report](projects-ux/integration/acceptance.md) and [96 current-main screenshots](projects-ux/integration/gallery.html). This supersedes the earlier integration-readiness assessment: visual UX acceptance does not establish full authenticated milestone acceptance. No runtime, curriculum, shared layout, Interview or AI code was changed during this validation.

The final fetch advanced `origin/main` to `736e407` after the completed run. Results remain pinned to `c08106a`; later AI/admin/shared-navigation changes are not covered. The [issue #9 correction plan](projects-ux/integration/issue-9-correction-plan.md) is ready for review, with a read-only complete-check-set reproduction.

## Final Resolution Update — December 14, 2026

- [Issue #9](https://github.com/nick227/codeschooler/issues/9) is resolved and closed by [PR #10](https://github.com/nick227/codeschooler/pull/10) (`e77b702`, `main` CI run `49205982172` green): all **45/45** submitted-file project milestones pass (`projectProbeOrdering.test.ts`), and `project-probe-parity.spec.ts` passes in both Chromium and Firefox.
- [Issue #7](https://github.com/nick227/codeschooler/issues/7) (shared navigation overflow) and [Issue #8](https://github.com/nick227/codeschooler/issues/8) (Chromium `151.0.7922.34` and Firefox `153.0` device-scaled `100%`/`200%` equivalent acceptance; see the native verification addendum for actual browser page zoom across Projects, Learn, Knowledge, and Interview) are resolved and documented in [zoom-acceptance.md](projects-ux/integration/zoom-acceptance.md).


## Stabilization closeout verification — December 14, 2026

PR #10 (`e77b702`) resolves sequential authoritative evaluation; PR #14 (`5e821ee`) resolves shared navigation and compact geometry. The final isolated verification targets committed main `ce2aa2e` without touching concurrent mastery/Interview/AI development. It corrects the earlier device-scaling claim with actual headed Chrome/Firefox keyboard page-zoom acceptance at 100% and 200%, physical pointer interactions and full-display screenshots. No further product changes or features were required. See the [stabilization report](projects-ux/integration/acceptance.md#stabilization-verification--december-14-2026), [before/after gallery](projects-ux/review.html) and [native zoom gallery](projects-ux/integration/zoom-acceptance.md).
