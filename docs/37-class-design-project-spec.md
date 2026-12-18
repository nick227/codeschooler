# 37 — Class design Projects application (docs/35 MR 4)

Status: **draft for review.** Nothing here is approved yet. Decisions needed
are listed under *Open questions*.

Related: [`docs/35-js-classes-curriculum-plan.md`](35-js-classes-curriculum-plan.md)
(Sections A and B, delivered),
[`docs/23-projects-v2-spec.md`](23-projects-v2-spec.md) (runtime, Judgment DOM
subset, `virtual:server`), [`AUTHORING.md`](AUTHORING.md) *Application
projects*.

## Goal

docs/35 ends with "a Projects application built from these patterns." The
Challenges in `classes` and `class-design` teach each pattern alone, in one
file, with the collaborators faked. This project puts those patterns together
in one running application, where they depend on each other:

- a **composition root** is the only place collaborators are constructed;
- services get their collaborators **through the constructor** and reject
  missing ones;
- an **observable store** is the single owner of application state;
- a **search controller** owns its in-flight request and cancels it
  (latest wins);
- a **component** has an explicit lifecycle, uses one `AbortController` to
  remove its DOM listeners and abort its request, and is disposed when the
  learner selects something else;
- formatting helpers **stay plain functions**, because a class would add
  nothing there.

The learner should come away able to explain where each object is created,
who owns each resource, and what releases it.

Prerequisite for learners: the `class-design` section. The project is
recommended after it, not locked behind it, the same as other projects.

## Recommended concept: Delivery Tracker

`js-project-delivery-tracker`, tree `delivery-tracker`.

A support agent searches shipments by reference or recipient, picks one, and
sees a detail panel with its status timeline. The panel refreshes itself while
it is open. Selecting another shipment disposes the old panel and mounts a new
one.

Why this concept:

- Search-as-you-type needs **latest-wins cancellation** in a realistic way.
- A detail panel that is replaced on every selection makes **dispose**
  necessary. A leaked listener or request shows up immediately as duplicate
  updates or a stale panel.
- Auto-refresh gives a natural reason to **inject a scheduler**, so checks can
  drive it with a fake and no real timers.
- It does not repeat the existing projects: Autocomplete Search (debounce,
  request ids, combobox keyboard), Task Board (store, persistence) and Caching
  Service (TTL/LRU, injected clock) each cover one piece. None of them uses
  classes, `AbortController` or component teardown.

Alternatives, if the concept does not fit the catalog: *Transit Departures
Board* (the same shape, with stops instead of shipments) or *Support Inbox*
(conversation panel replaced on selection). Both use the same milestone plan.

## Application shape

```
index.html, styles.css
server/app.js            simulated API (virtual:server), given in the starter
shared/shipments.js      seed data shared by the server and checks
js/main.js               composition root: createApp(root, deps) → { dispose }
js/api-client.js         class ShipmentApi
js/store.js              class TrackerStore
js/search.js             class ShipmentSearch
js/detail-panel.js       class ShipmentPanel
js/format.js             plain functions: formatStatus, formatEta, formatEvent
```

The server is given, so the work stays on client-side class design. It exposes
`GET /api/shipments?q=` and `GET /api/shipments/:id`, and returns 404 for
unknown ids and 500 for a seeded `FAIL` reference, so error paths can be
checked. As in every `virtual:server` project, learners are told that the
backend is a browser simulation.

`createApp(root, { api, scheduler })` is the only exported entry point.
`main.js` builds the real dependencies for the preview. Checks build fakes.

## Milestones

Cumulative, in the same tree. Each one adds tested behavior, so the loader's
synthesized *previous milestone* fixture fails.

| # | Id suffix | Focus files | Learner builds | Checks enforce (behavior, via harness exports) | Authored rejected fixture |
|---|---|---|---|---|---|
| 1 | `-api` | `js/api-client.js` | `ShipmentApi` with `constructor({ fetch, baseUrl })`; `search(q, { signal })` and `get(id, { signal })`; a non-2xx response throws an `ApiError` carrying `status` | missing `fetch` throws a `TypeError` naming it; the injected fetch is called (a fake records the calls) with the signal passed through; 404 becomes `ApiError` with status 404; nothing reads the global `fetch` | uses global `fetch` instead of the injected one |
| 2 | `-store` | `js/store.js`, `js/main.js` | `TrackerStore` with private state; `subscribe(fn)` returns `unsubscribe`; `update(patch)` notifies after the change with a frozen snapshot, and not at all when nothing changed; it loops over a copy of the listeners; the results list renders from the store | trace of listener calls before and after unsubscribing; an unchanged update does not notify; a listener that unsubscribes during notification does not cause another to be skipped; snapshot is frozen; `Object.keys(store)` is empty | removes the listener from the array while notifying, so the next listener is skipped |
| 3 | `-search` | `js/search.js`, `js/main.js` | `ShipmentSearch` owns a `#controller`; each `search(q)` aborts the previous one; it ignores `AbortError`; real failures go to the store as an error state; input events drive it | with a fake API holding deferreds that the check resolves by hand: resolving the older request after the newer one does not change the results; the previous signal is aborted; a 500 response shows the error state; an empty query clears results without a request | applies whichever response arrives last (no abort or identity check) |
| 4 | `-panel` | `js/detail-panel.js`, `js/main.js` | `ShipmentPanel` with `idle → running → disposed`; `start()` registers DOM listeners with `{ signal }`, loads the shipment and schedules refreshes through the injected scheduler; `dispose()` aborts once, cancels the schedule and is idempotent; selecting a shipment disposes the previous panel; `createApp(...).dispose()` tears everything down | after selecting A then B: A's listeners no longer fire, A's in-flight request was aborted, A's refresh is cancelled (the fake scheduler has no pending tasks for A); `dispose()` twice does not throw; `start()` after dispose throws; app `dispose()` leaves no subscribers and no scheduled work | `dispose()` removes the click listener but leaves the refresh scheduled |

`js/format.js` is in the starter as plain functions. Milestone 4's
`solutionNotes` and the project's `solutionGuide` explain why it stays that
way (docs/35 topic 10). The checks don't police it.

Each milestone has a three-level hint ladder (L1–L2 prose, L3 a blueprint),
a `requirements` checklist that names the file to edit, and `solutionNotes`
on why, not only what. The project has at least two tailored `references`
(constructor injection; one `AbortController` per lifetime) and a
`solutionFileGuides` entry for every final file.

Skills (all exist): `javascript.classes`, `javascript.encapsulation`,
`javascript.dependency_injection`, `javascript.resource_lifecycle`,
`javascript.cancellation`, `javascript.state_management`,
`javascript.dom_events`, `javascript.async_await`, `javascript.fetch_api`,
`javascript.error_handling`.

Runtime: `dom: true`, `virtualApi: true`, `storage: false`, `network: false`.
Checks drive everything through the harness (`mountX(root, deps)` with fakes
and microtask loops), with no reliance on real timers.

## Runtime prerequisite (MR 4a)

I checked both Judgment hosts on main. Two gaps stop milestones 3 and 4 from
being judged the same way in the browser and in QuickJS:

| Gap | Where | Effect today |
|---|---|---|
| `addEventListener(type, fn, { signal })` ignores `signal` | `packages/language-javascript/src/minimalDom.ts` (keeps `once`, drops `signal`) | server Judgment keeps the listener after `abort()`, so a correct panel fails the signed-in check while passing in the browser |
| the connected `fetch` ignores `init.signal` | `packages/project-runtime/src/virtualServer.ts` | an aborted request still resolves, so "the previous request was aborted" can't be observed through the real client, and the preview behaves differently from a real browser |

The server already injects `abortControllerPrelude()` into project
evaluation, because projects are linked into one program and judged by
`AuthoritativeEvaluationService`. Nothing else is missing.

MR 4a, a runtime change that needs explicit approval per `AUTHORING.md`,
like MR 2:

- `minimalDom`: honor `options.signal`. Skip registration when the signal is
  already aborted; otherwise remove the listener on `abort`. Apply the same to
  `document.addEventListener`.
- `virtualServer` connected `fetch`: reject with a `DOMException` named
  `AbortError` (the signal's `reason`) when `init.signal` is aborted before
  dispatch or during simulated latency; a request that has already been
  handled is not affected. `request(app, …)` for checks is unchanged.
- Extend the parity corpus (`abortParityCorpus.ts`) with DOM-listener and
  aborted-fetch programs, run in Node, QuickJS, Chromium and Firefox (Worker
  and DOM), as #32 did. Update the Judgment DOM subset table in docs/23.

The project MR (4b) waits for 4a to merge, the same way the cancellation
challenges waited for #32.

## Delivery

| MR | Contents |
|---|---|
| **4a. Runtime** | minimal-DOM `signal` support, `virtual:server` fetch abort, parity corpus, docs/23 update |
| **4b. Delivery Tracker** | project YAML, tree (starter, four overlays, checks), authored rejected fixtures, `project-apps.spec.ts` scenario driving the solved app in the real preview, catalog entry; docs/35 MR 4 marked delivered |

Per-project loop (from `AUTHORING.md`): starter, overlays, then checks;
`pnpm content:validate`; `pnpm exec tsx scripts/project-debug.ts
js-project-delivery-tracker`; both fixture suites; the e2e scenario;
`pnpm content:gate`.

## Open questions

1. **Concept:** Delivery Tracker, or one of the alternatives?
2. **Milestone count:** four as above, or fold the store into the search
   milestone for three (the gate minimum)? Four keeps each rejected fixture
   aimed at one mistake.
3. **Server in the starter:** given (recommended, keeps the focus on class
   design), or a fifth milestone where the learner writes the routes?
4. **MR 4a approval:** the two runtime changes above.
