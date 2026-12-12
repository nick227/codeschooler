# Browser multi-file development runtimes

**Date:** 2026-12-12  
**Audience:** Code Trainer / education platform architecture  
**Constraint:** Prefer primary sources (official docs, specs, vendor ToS). Secondary blog/GitHub issues cited only when vendors document constraints there.

**Current product baseline:** JS execution in disposable Workers; DOM exercises in opaque-origin, CSP-restricted iframes; authenticated completion re-evaluated in capped QuickJS WASM on the server ([`docs/adr/0001-execution-judgment-submission.md`](../adr/0001-execution-judgment-submission.md)).

---

## 1. StackBlitz WebContainers

### Capabilities

- Browser-based runtime for **Node.js applications and OS commands** entirely inside a browser tab ([Introduction](https://webcontainers.io/guides/introduction)).
- Public API: `@webcontainer/api` — `WebContainer.boot()`, virtual `fs`, `mount()`, `spawn()` (e.g. `npm install`, `npm run dev`), `server-ready` → preview iframe URL ([Quickstart](https://webcontainers.io/guides/quickstart), [API](https://webcontainers.io/api)).
- Native package managers in-browser: npm, pnpm, yarn ([home](https://webcontainers.io/)).
- Single concurrent boot instance; boot is expensive ([API](https://webcontainers.io/api)).
- Marketed for tutorials, in-product IDEs, AI coding UIs; used by Svelte/Angular/Nuxt learning envs ([Introduction](https://webcontainers.io/guides/introduction)).

### Licensing / pricing

- **Production commercial/for-profit use requires a commercial license** (POC/prototype exempt) ([Commercial Usage](https://webcontainers.io/enterprise)).
- ToS §1.5(c): WebContainer API subject to license tiers, session limits, and Pricing Page limits; production/commercial use or use beyond limits requires an active plan or written license ([Terms](https://stackblitz.com/terms-of-service)).
- Acceptable Use Policy: may not use WebContainer API outside plan/session limits or in production/commercial setting without a plan/license that includes that use ([AUP](https://stackblitz.com/acceptable-use-policy)).
- Pricing page lists **WebContainer API under Enterprise** (contact sales); no public self-serve API price ([Pricing](https://stackblitz.com/pricing)).
- `configureAPIKey` for commercial usage ([API](https://webcontainers.io/api)).
- Older FAQ (2023): free for most users; “nominal charge” above 10k API requests/month for high commercial usage — treat as historical; current ToS/enterprise page govern ([FAQs](https://developer.stackblitz.com/guides/user-guide/general-faqs)).

### Security model

- Runs client-side; marketed as avoiding cloud VMs for untrusted code ([Introduction](https://webcontainers.io/guides/introduction), [AI page](https://webcontainers.io/ai)).
- Requires **SharedArrayBuffer** → page must be **cross-origin isolated** via:
  - `Cross-Origin-Embedder-Policy: require-corp` (or `credentialless`)
  - `Cross-Origin-Opener-Policy: same-origin`
  ([Configuring Headers](https://webcontainers.io/guides/configuring-headers), [Quickstart](https://webcontainers.io/guides/quickstart)).
- Production must be HTTPS ([Quickstart](https://webcontainers.io/guides/quickstart)).
- Preview servers get separate URLs; third-party cookie / storage blocking can break Service Workers used for project domains ([Browser config](https://webcontainers.io/guides/browser-config)).
- Chromium has fullest support; Firefox alpha / Safari beta with COI limitations for embedded previews ([Browser support](https://webcontainers.io/guides/browser-support)).

### Offline / self-host constraints

- Marketing claims “works offline” vs cloud VMs ([Introduction](https://webcontainers.io/guides/introduction)).
- Community reports / staff: runtime still depends on remote assets; not fully offline on reload ([issue #992](https://github.com/stackblitz/webcontainer-core/issues/992) — not primary product docs).
- Staff (2023): hosting/proxying the WebContainer service on your own domain **not available** for the standard API; COEP required because of SAB/Atomics ([issue #991](https://github.com/stackblitz/webcontainer-core/issues/991)).
- **Enterprise** offering lists self-hosted / on-prem / VPC options ([Commercial Usage](https://webcontainers.io/enterprise), [Pricing](https://stackblitz.com/pricing)). FAQ (2023): WebContainers on Enterprise Server “in the works” — confirm with sales ([FAQs](https://developer.stackblitz.com/guides/user-guide/general-faqs)).

### Node-in-browser / npm

- First-class: `spawn('npm', ['install'])` etc. ([Quickstart](https://webcontainers.io/guides/quickstart), [Installing dependencies](https://webcontainers.io/tutorial/3-installing-dependencies)).
- Private npm via StackBlitz auth + Enterprise private registries ([API `auth`](https://webcontainers.io/api), [Enterprise](https://webcontainers.io/enterprise)).

---

## 2. CodeSandbox Sandpack / Nodebox

### Multi-file + preview

- Multi-file via `files` map (path → code); templates (React, vanilla, etc.); `SandpackPreview` runs the bundler ([Usage](https://sandpack.codesandbox.io/docs/getting-started/usage), [Components](https://sandpack.codesandbox.io/docs/advanced-usage/components)).
- Clients: `SandpackRuntime` (browser frameworks / CodeSandbox bundler), `SandpackNode` (Nodebox), `SandpackStatic` (SW static server) ([Client](https://sandpack.codesandbox.io/docs/advanced-usage/client)).

### Licensing

- **Sandpack: Apache License 2.0** ([FAQ](https://sandpack.codesandbox.io/docs/resources/faq), [LICENSE](https://github.com/codesandbox/sandpack/blob/main/LICENSE)).
- **Commercial:** free use of Sandpack templates **except** Next.js, any Vite template, Astro, Node, and **any Nodebox runtime** sandbox — those need Nodebox commercial contact (`sales@codesandbox.io`) ([FAQ](https://sandpack.codesandbox.io/docs/resources/faq)).
- **Nodebox is not open-source** ([FAQ](https://sandpack.codesandbox.io/docs/resources/faq)).

### Architecture / security

- Bundler hosted in an **iframe on a different subdomain** so evaluated code cannot tamper with host-domain cookies; also isolates styles/JS from the parent page ([Hosting the Bundler](https://sandpack.codesandbox.io/docs/guides/hosting-the-bundler)).
- Self-host bundler possible via `codesandbox-client` build + `bundlerURL` ([same](https://sandpack.codesandbox.io/docs/guides/hosting-the-bundler)).
- Nodebox: worker + polyfilled Node APIs; no SharedArrayBuffer (broader browser support vs WebContainers); CDN + preview domains needed to start; then offline ([FAQ](https://sandpack.codesandbox.io/docs/resources/faq)).
- Nodebox limits: no native napi modules; no raw DB sockets; large monorepos weak ([FAQ](https://sandpack.codesandbox.io/docs/resources/faq)).

---

## 3. WebContainer API vs DIY (SW virtual FS + blob imports + iframe preview)

| Concern | WebContainers | DIY (SW FS + blob/import map + iframe) |
| --- | --- | --- |
| Node / npm / Vite / Express | Built-in | Must simulate or avoid; no real npm without a Node-in-browser product |
| Integration | High: COOP/COEP site-wide impact, API key, preview domains | Medium–high eng cost; fits existing Worker/iframe hosts |
| License | Commercial for for-profit production | Own code + browser APIs; no WC license |
| Self-host | Standard API tied to StackBlitz infra; Enterprise for on-prem | Fully yours |
| Isolation | Vendor sandbox + separate preview origins | You own CSP + `sandbox` opaque origin (matches current DOM path) |
| Authoritative grading | Still need server re-eval (QuickJS) | Same — client never trusted |

DIY building blocks (standards):

- **ES modules / import maps** — bare specifiers remapped in-document; maps are document-scoped JSON in `<script type="importmap">` ([MDN Modules on the web](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Modules/Modules_on_the_web)).
- **`blob:` URLs** inherit creator origin (unlike `data:` opaque origin); CSP must allow `blob:` for workers/scripts ([MDN Worker()](https://developer.mozilla.org/en-US/docs/Web/API/Worker/Worker)).
- **`iframe` `srcdoc`** — inline HTML; location `about:srcdoc`; relative URLs resolve against embedder; combine with `sandbox` for UGC ([MDN iframe](https://developer.mozilla.org/en-US/docs/Web/HTML/Element/iframe)).
- **Service Worker** — can intercept fetches for a virtual project tree (pattern used by SandpackStatic / many DIY playgrounds); not a substitute for Node.

**Verdict:** DIY wins when Node is not required (HTML/CSS/JS multi-file + graded checks). WebContainers wins when learners need real Node toolchains; cost is license + COI + vendor coupling.

---

## 4. Browser-native primitives

### Comlink

- Tiny RPC over `postMessage` for Workers / MessagePorts / windows (`Comlink.wrap` / `expose`) ([Comlink README](https://github.com/GoogleChromeLabs/comlink), [npm](https://www.npmjs.com/package/comlink)).
- Apache-2.0. Useful for cleaner Worker/iframe bridges; **not** a multi-file runtime.

### OPFS (Origin Private File System)

- Origin-private, not user-visible; quota-limited like other origin storage; no permission prompts for OPFS access; sync access handles in workers ([MDN OPFS](https://developer.mozilla.org/en-US/docs/Web/API/File_System_API/Origin_private_file_system)).
- Good for **persisting drafts / project trees client-side**, not for isolation of untrusted code.

### IndexedDB

- Large structured client storage; same-origin; async; available in workers ([MDN IndexedDB](https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API)).
- Same role as OPFS: persistence of learner state, not a sandbox.

### Import maps + blob modules + srcdoc

- Compose multi-file browser JS without a bundler for ESM curricula.
- Limitations: no Node builtins; dependency graph must be remapped to URLs (CDN or blobs); import maps don’t apply in workers per MDN note ([Modules on the web](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Modules/Modules_on_the_web)).

---

## 5. Deno Deploy / Wasmer / other WASM

### Deno Deploy

- **Edge/server serverless**, not a browser learner runtime ([Deno Deploy](https://deno.com/deploy), [Runtime](https://docs.deno.com/deploy/reference/runtime/)).
- Runs Deno in isolated Linux environments with `--allow-all` on Deploy ([Runtime docs](https://docs.deno.com/deploy/reference/runtime/)).
- **Opposite** of “minimize server execution cost” for interactive learner runs; useful only if you deliberately host per-learner cloud sandboxes (Subhosting model — [Deno blog](https://deno.com/blog/build-secure-performant-cloud-platform)).
- Note: Deploy sunset messaging appears on docs as of fetch date — verify before any bet ([Runtime](https://docs.deno.com/deploy/reference/runtime/)).

### Wasmer JS SDK (`@wasmer/sdk`)

- Embeds Wasmer/WASIX in **Node or browser**; local packages, not a remote sandbox service ([Wasmer JS SDK](https://docs.wasmer.io/runtime/js/)).
- Browser: Web Workers + SharedArrayBuffer → same COOP/COEP requirement; outbound TCP via WISP proxy; can expose guest HTTP ports ([same](https://docs.wasmer.io/runtime/js/)).
- Strong for running **WASM packages** (Python, etc.); not a drop-in Node/npm teaching IDE; package download + COI complexity.
- Capability-oriented sandbox (“no file/network unless enabled”) ([Runtime](https://docs.wasmer.io/runtime/)).

### QuickJS WASM (current server authority)

- Already the product’s **authoritative** Judgment host for authenticated checks ([ADR 0001](../adr/0001-execution-judgment-submission.md)). Keep this independent of whichever UX runtime you pick for Run.

---

## 6. Security: opaque iframes, CSP, network, credentials

### Opaque / sandboxed iframes

- HTML: `sandbox` treats content as from a **unique opaque origin**; forms/scripts/APIs disabled unless keywords re-enable; `allow-same-origin` restores real origin ([HTML Standard – iframe sandbox](https://html.spec.whatwg.org/multipage/iframe-embed-object.html#attr-iframe-sandbox)).
- **Do not** combine `allow-scripts` + `allow-same-origin` when the embed is same-origin as the host — embedded page can remove `sandbox` and escape ([HTML Standard](https://html.spec.whatwg.org/multipage/iframe-embed-object.html#attr-iframe-sandbox), [MDN iframe](https://developer.mozilla.org/en-US/docs/Web/HTML/Element/iframe)).
- Hostile content should also be served from a **separate dedicated domain** so opening the URL directly doesn’t inherit host cookies ([HTML Standard](https://html.spec.whatwg.org/multipage/iframe-embed-object.html#attr-iframe-sandbox)).
- Sandpack’s external subdomain bundler is the same cookie-isolation principle ([Hosting the Bundler](https://sandpack.codesandbox.io/docs/guides/hosting-the-bundler)).

### CSP

- Use CSP to constrain scripts/workers (`script-src` / `worker-src`, including `blob:` if used) and embedding (`frame-ancestors`) ([MDN CSP](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CSP), [MDN Worker](https://developer.mozilla.org/en-US/docs/Web/API/Worker/Worker)).
- Cross-origin isolation (COOP/COEP) for SAB is a **different** layer; it affects what the **host page** can embed and credentialed subresources ([WebContainers headers](https://webcontainers.io/guides/configuring-headers), [StackBlitz COOP/COEP primer](https://blog.stackblitz.com/posts/cross-browser-with-coop-coep/)).

### Network isolation / credential leakage

- Opaque origin + no `allow-same-origin` → no access to parent cookies/storage ([HTML sandbox / origin](https://html.spec.whatwg.org/multipage/iframe-embed-object.html#attr-iframe-sandbox)).
- `iframe` `credentialless` loads in an ephemeral context without network cookies/storage of its origin (COEP helper) ([MDN iframe](https://developer.mozilla.org/en-US/docs/Web/HTML/Element/iframe)).
- Client runtimes that fetch npm from public CDNs still allow **exfiltration via fetch** unless CSP/`connect-src` or network proxies restrict egress — plan curriculum egress explicitly.
- Never send session cookies into learner preview origins; never trust client pass counts for XP ([ADR 0001](../adr/0001-execution-judgment-submission.md)).

---

## Comparison table

Scores are relative for **this** education product (JS-first, authoritative QuickJS, minimize server compute).

| Option | Integrate complexity | Isolation quality | License / cost | HTML/CSS/JS + FE | Simulated BE / Node | Node required? | Offline / self-host | Fit for authoritative eval |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Current: Worker + opaque iframe + QuickJS** | Low (already shipped) | High (opaque + CSP + capped QuickJS) | Own code | Language + DOM exercises | Weak (no real Node) | No | Yes | Excellent — already ADR-aligned |
| **DIY multi-file (VFS + blob/import map + sandboxed preview)** | Medium | High if opaque + CSP + optional separate preview origin | Own + browser APIs | Strong multi-file static/ESM | Mock only (fetch stubs) | No | Yes | Excellent — keep QuickJS for Submit |
| **Sandpack Runtime (non-Nodebox templates)** | Low–medium | High (cross-subdomain iframe); self-host bundler optional | Apache-2.0 commercially OK for non-Nodebox templates | Strong (React etc. via bundler) | Limited without Nodebox | No for classic templates | Bundler SW cache; CDN on first load | Good UX; Submit still QuickJS / isomorphic |
| **Sandpack Nodebox / Vite-Node templates** | Medium | Worker + preview domains; not SAB | **Commercial license required** | Strong FE frameworks | Express etc. with Nodebox limits | Yes (polyfilled) | Needs network to boot | Same — don’t trust client |
| **WebContainers API** | High (COOP/COEP, boot, preview URLs, browser quirks) | Vendor sandbox + preview origins; host page COI | **Commercial/Enterprise license** for for-profit production | Excellent (Vite etc.) | Excellent (real npm/Node) | Yes | Not fully offline; self-host = Enterprise | UX only; authority stays QuickJS/server |
| **Wasmer browser SDK** | High (COI, packages, WISP for net) | Capability sandbox | SDK/package licensing per Wasmer terms — verify | Via WASM pkgs, not typical FE IDE | Possible with WASIX pkgs | No (Wasm pkgs, not Node) | Packages cached in browser storage after download | Possible for exotic langs; overkill for JS MVP |
| **Deno Deploy / Subhosting** | High (cloud tenancy) | Strong server isolation | Cloud usage cost | Via deployed apps | Real server | Server-side Deno/Node compat | N/A (server) | Increases server cost — poor default |

---

## Recommendation

**Primary path: extend the existing Execution hosts with a first-party multi-file layer; keep QuickJS (Judgment + Submission) authoritative.**

1. **Do not adopt WebContainers as the default Learn/Interview runtime.**  
   You already avoid Node for most pedagogy. WebContainers forces commercial licensing for for-profit production ([Enterprise](https://webcontainers.io/enterprise), [ToS](https://stackblitz.com/terms-of-service)), COOP/COEP on the app shell ([Headers](https://webcontainers.io/guides/configuring-headers)), and vendor preview/SW domains ([Browser config](https://webcontainers.io/guides/browser-config)). That is the opposite of a lean, self-owned teaching stack unless a specific Product mode needs real `npm`/`node`.

2. **For multi-file HTML/CSS/JS and “simulated FE” Projects:**  
   Build on DIY: in-memory (or OPFS-backed) file tree → blob URLs / import maps for ESM → **sandboxed `iframe` without `allow-same-origin`** (opaque origin) + CSP, matching today’s DOM isolation ([HTML sandbox](https://html.spec.whatwg.org/multipage/iframe-embed-object.html#attr-iframe-sandbox)). Use Comlink only as ergonomic RPC ([Comlink](https://github.com/GoogleChromeLabs/comlink)). Persist drafts with OPFS/IndexedDB ([OPFS](https://developer.mozilla.org/en-US/docs/Web/API/File_System_API/Origin_private_file_system), [IndexedDB](https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API)).

3. **Optional: Sandpack Runtime (Apache templates only) for framework demos.**  
   Use when you want React/Vue bundling without owning a bundler. Stay off Nodebox/Vite/Next commercial templates unless you buy that license ([FAQ](https://sandpack.codesandbox.io/docs/resources/faq)). Prefer self-hosted `bundlerURL` on a **dedicated subdomain** for cookie isolation ([Hosting the Bundler](https://sandpack.codesandbox.io/docs/guides/hosting-the-bundler)).

4. **Reserve WebContainers / Nodebox for an explicit “Node projects” tier.**  
   Only if curriculum requires Vite CLI, Express, or real `package.json` install — and budget for Enterprise/API license + COI engineering. Even then, **Run = client UX; Submit = server QuickJS (or a separate capped Node isolate)** so XP stays server-authoritative ([ADR 0001](../adr/0001-execution-judgment-submission.md)).

5. **Do not use Deno Deploy as the learner Run host** if the goal is minimizing server execution cost ([Deno Deploy](https://deno.com/deploy)). Wasmer browser is a research option for non-JS WASM languages later, not for replacing the JS teaching loop ([Wasmer JS](https://docs.wasmer.io/runtime/js/)).

**Bottom line:** Minimize cost and keep authority by **client Execution (Worker + opaque iframe + optional DIY multi-file / Sandpack Runtime) + server QuickJS Judgment**. Buy Node-in-browser (WebContainers/Nodebox) only when pedagogy truly requires Node—not for multi-file alone.

---

## Source index

| Topic | URL |
| --- | --- |
| WebContainers intro | https://webcontainers.io/guides/introduction |
| WebContainers quickstart | https://webcontainers.io/guides/quickstart |
| WebContainers API | https://webcontainers.io/api |
| WebContainers headers / COI | https://webcontainers.io/guides/configuring-headers |
| WebContainers browser support | https://webcontainers.io/guides/browser-support |
| WebContainers browser config | https://webcontainers.io/guides/browser-config |
| WebContainers commercial | https://webcontainers.io/enterprise |
| StackBlitz ToS | https://stackblitz.com/terms-of-service |
| StackBlitz AUP | https://stackblitz.com/acceptable-use-policy |
| StackBlitz pricing | https://stackblitz.com/pricing |
| StackBlitz FAQs (API license) | https://developer.stackblitz.com/guides/user-guide/general-faqs |
| Sandpack FAQ / license | https://sandpack.codesandbox.io/docs/resources/faq |
| Sandpack usage (files) | https://sandpack.codesandbox.io/docs/getting-started/usage |
| Sandpack client | https://sandpack.codesandbox.io/docs/advanced-usage/client |
| Sandpack hosting bundler | https://sandpack.codesandbox.io/docs/guides/hosting-the-bundler |
| MDN OPFS | https://developer.mozilla.org/en-US/docs/Web/API/File_System_API/Origin_private_file_system |
| MDN IndexedDB | https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API |
| MDN modules / import maps | https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Modules/Modules_on_the_web |
| MDN Worker / blob origins | https://developer.mozilla.org/en-US/docs/Web/API/Worker/Worker |
| MDN iframe / sandbox / srcdoc | https://developer.mozilla.org/en-US/docs/Web/HTML/Element/iframe |
| MDN CSP | https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CSP |
| HTML iframe sandbox | https://html.spec.whatwg.org/multipage/iframe-embed-object.html#attr-iframe-sandbox |
| Comlink | https://github.com/GoogleChromeLabs/comlink |
| Wasmer JS SDK | https://docs.wasmer.io/runtime/js/ |
| Deno Deploy | https://deno.com/deploy |
| Deno Deploy runtime | https://docs.deno.com/deploy/reference/runtime/ |
