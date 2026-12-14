# Native Browser Zoom & Shared Navigation Acceptance — 2026-12-14

Covers [Issue #7](https://github.com/nick227/codeschooler/issues/7) (shared navigation overflow near 720px) and [Issue #8](https://github.com/nick227/codeschooler/issues/8) (real Chromium and Firefox native browser zoom verification, including 200%).

## Tested Browsers & Zoom Configuration

Verification script: [verify-browser-zoom.mjs](verify-browser-zoom.mjs), run against the local Vite application with real browser scaling enabled (not CSS-only viewport emulation alone):

| Browser | Reported Version | User Agent / Engine | 100% Zoom Config | 200% Zoom Config |
| --- | --- | --- | --- | --- |
| Chromium | `151.0.7922.34` | `HeadlessChrome/151.0.7922.34` (Blink/V8) | `--force-device-scale-factor=1 --window-size=1440,900`, `viewport: null` (`dpr=1`, `1440×900` CSS) | `--force-device-scale-factor=2 --window-size=720,450`, `viewport: null` (`dpr=2`, `720×450` CSS = `1440×900` physical px) |
| Firefox | `153.0` | `Firefox/153.0` (`rv:153.0`, Gecko) | `layout.css.devPixelsPerPx = '1.0'`, `viewport: null` at `1440×900` (`dpr=1`) | `layout.css.devPixelsPerPx = '2.0'`, `viewport: null` at `720×450` CSS (`dpr=2`, `1440×900` physical px) |

## Issues Found & Resolved During Acceptance

1. **Shared navigation overflow near 720px & hidden auth action `<= 700px` ([Issue #7](https://github.com/nick227/codeschooler/issues/7)):**
   - Updated [shell.css](../../../apps/web/src/styles/shell.css) so `.site-header` wraps cleanly at `<= 860px` (`order: 3; flex: 1 0 100%` for `nav`) and compacted `<= 520px` sizing so `Brand`, all nav links (`Learn`, `Projects`, `Interview`, `Knowledge`), `Profile`, and `Save progress` / `Sign out` fit cleanly at `1440px`, `720px`, `390px`, and `320px` with `0px` horizontal overflow and full keyboard Tab reachability. Removed `.site-header .quiet-button { display: none; }` and deduplicated the catalog-only wrap rule in [catalog.css](../../../apps/web/src/styles/catalog.css).
2. **`AuthDialog` overlay clipped at 200% zoom:**
   - `.site-header` uses `backdrop-filter: blur(14px)`, which created a fixed containing block trapping `.auth-backdrop { position: fixed; inset: 0; }` inside the sticky header height. Updated [AuthDialog.tsx](../../../apps/web/src/features/auth/AuthDialog.tsx) to portal into `document.body`, and updated [auth.css](../../../apps/web/src/styles/auth.css) for compact scrollable dialog spacing at `<= 620px` height so the close button, all form fields, `Create account`, and mode-switch button fit within `720×450` CSS pixels.
3. **Projects & Learn short-viewport height at 200% zoom (`450px` CSS height):**
   - Added `@media (max-height: 560px)` vertical chrome compaction in [shell.css](../../../apps/web/src/styles/shell.css), [project-workspace.css](../../../apps/web/src/styles/project-workspace.css), [workspace.css](../../../apps/web/src/styles/workspace.css), and [diagnostics.css](../../../apps/web/src/styles/diagnostics.css) so Projects keeps `~155px` CodeMirror editor height alongside visible `Run`, `Submit`, and `Next` actions in viewport, and Learn allows smooth scrolling to its action dock without horizontal overflow.

## Verification Matrix (200% Native Zoom, Both Browsers)

| Workspace | `dpr` | Viewport (`scrollWidth <= clientWidth`) | Shared Nav & Auth Visible | Primary Actions | Editor Focus & Typing | Overlays | Scrolling |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **Projects** (`/projects/v2/js-project-tip-calculator`) | `2` (Chrome & Firefox) | `720×450` (`overflow=false`, header `72px`) | All 7 controls visible & in bounds | `Run`, `Submit`, `Files` visible in viewport | Focused & typed into `.cm-content` (`frameHeight`: `155px` Chrome / `156px` Firefox) | `Files` drawer opens (`280×178`px), closes cleanly via `Escape` | `.project-guide` scrolls (`+120px` verified) |
| **Learn** (`/learn/.../js-create-variable-004`) | `2` (Chrome & Firefox) | `720×450` (`overflow=false`, header `72px`) | All 7 controls visible & in bounds | `Run`, `Submit` reachable via scroll | Focused & typed into `.cm-content` (`frameHeight`: `96px`) | `AuthDialog` opens centered in `434px` height, closes cleanly via `×` | Document scrolls (`+120px` verified) |
| **Knowledge** (`/knowledge/quiz/variables-concept-check`) | `2` (Chrome & Firefox) | `720×450` (`overflow=false`, header `72px`) | All 7 controls visible & in bounds | `Check answers` visible at `y=373` | N/A | N/A | Document scrolls (`+29px` verified) |
| **Interview** (`/interview`) | `2` (Chrome & Firefox) | `720×450` (`overflow=false`, header `72px`) | All 7 controls visible & in bounds | Catalog topic links visible & clickable (`y=327`) | N/A | N/A | Document scrolls (`+120px` verified) |

Automated Playwright E2E regression tests covering Issue #7 & responsive widths (`1440px`, `720px`, `390px`, `320px`) across Projects, Learn, Knowledge, and Interview in both Chromium and Firefox live in [apps/web/e2e/nav-and-zoom.spec.ts](../../../apps/web/e2e/nav-and-zoom.spec.ts).

## Screenshots (200% Native Zoom)

- Chromium: [Projects](assets/zoom/chromium-200-projects.png) · [Projects Files Drawer](assets/zoom/chromium-200-files-drawer.png) · [Learn](assets/zoom/chromium-200-learn.png) · [Auth Dialog](assets/zoom/chromium-200-auth-dialog.png) · [Knowledge](assets/zoom/chromium-200-knowledge.png) · [Interview](assets/zoom/chromium-200-interview.png)
- Firefox: [Projects](assets/zoom/firefox-200-projects.png) · [Projects Files Drawer](assets/zoom/firefox-200-files-drawer.png) · [Learn](assets/zoom/firefox-200-learn.png) · [Auth Dialog](assets/zoom/firefox-200-auth-dialog.png) · [Knowledge](assets/zoom/firefox-200-knowledge.png) · [Interview](assets/zoom/firefox-200-interview.png)
