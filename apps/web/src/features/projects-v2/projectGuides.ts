export interface ProjectGuideContent {
  paragraphs: string[]
  requirements: string[]
}

export const PROJECT_GUIDES: Record<string, ProjectGuideContent> = {
  'js-project-chat-widget': {
    paragraphs: [
      'Build a full-stack support chat widget with shared message rules in `shared/messages.js`, simulated API routes in `server/app.js`, safe DOM rendering in `client/view.js`, and async UI coordination in `client/main.js`.',
      'Appending an optimistic message before the `POST` completes keeps the interface responsive, while a timed typing indicator and unread counter keep conversation state clear whether the panel is open or minimized.',
    ],
    requirements: [
      'Implement `validateMessageText(text)` and `createAssistantReply(userText)` in `shared/messages.js` (trimming text and rejecting empty or > 300 character messages).',
      'Implement `GET /api/messages` and `POST /api/messages` (`201` on valid messages, `422` on invalid input) in `server/app.js`.',
      'Implement `renderChatView(elements, state)` in `client/view.js` using `textContent` and `mountChatWidget(root, options)` in `client/main.js` to handle history loading, optimistic sends, typing timers (`REPLY_DELAY_MS`), failed state, and unread counts.',
    ],
  },

  'js-project-safe-rendering': {
    paragraphs: [
      'Build a comment renderer that displays formatted user text safely without `innerHTML`. URL allowlisting lives in `js/urls.js`, inline formatting tokenization lives in `js/tokens.js`, and DOM node creation lives in `js/render.js`.',
      'By parsing only explicit backtick code spans and `[label](href)` links into plain data tokens and building elements with `textContent`, raw HTML tags and `javascript:` URLs are rendered harmlessly as plain text.',
    ],
    requirements: [
      'Implement `sanitizeUrl(rawUrl)` in `js/urls.js` to strip control characters and allow only `http:`, `https:`, `mailto:`, and single-slash relative paths.',
      'Implement `parseInlineTokens(text)` in `js/tokens.js` returning `{ type: \'text\' | \'code\' | \'link\', ... }` objects without HTML parsing.',
      'Implement `renderSafeComment(container, { author, body })` in `js/render.js` using `document.createElement` and `textContent`, falling back to plain text when `sanitizeUrl` rejects a link.',
    ],
  },

  'js-project-document-db': {
    paragraphs: [
      'Build an in-memory NoSQL document database and explore it with the prebuilt inspector in `index.html`. Query operators and projections live in `js/matcher.js`, collection storage and constraints live in `js/collection.js`, and cross-collection lookups live in `js/database.js`.',
      'Cloning documents on insert and read prevents caller mutations from corrupting stored records, while keeping `lookup()` non-mutating lets you join normalized collections on read.',
    ],
    requirements: [
      'Implement `getByPath(obj, path)`, `matchesQuery(doc, query)`, and `projectDoc(doc, projection)` in `js/matcher.js` (supporting dot paths, `$eq`, `$gt`, `$gte`, `$lt`, `$lte`, `$in`, `$contains`, and inclusion/exclusion projections).',
      'Implement `createCollection(name, initialDocs)` in `js/collection.js` with cloned storage, auto-generated or unique `_id` enforcement, `find` (with `sort`, `limit`, `projection`), `updateOne` (`$set`), and `deleteOne`.',
      'Implement `createDatabase()` in `js/database.js` to manage named collections and join documents across collections with `lookup(sourceDocs, { from, localField, foreignField, as })`.',
    ],
  },

  'js-project-caching-service': {
    paragraphs: [
      'Build an in-memory caching service and inspect it through the prebuilt UI in `index.html`. Deterministic time checks live in `js/clock.js`, bounded LRU and TTL storage lives in `js/cache.js`, and cache-aside loading lives in `js/loader.js`.',
      'Using an injectable clock lets TTL expiration be tested without waiting in real time, and coalescing concurrent misses in `loader.js` prevents duplicate backend fetches for the same key.',
    ],
    requirements: [
      'Implement `createClock(nowFn)` in `js/clock.js` returning `{ now(), isExpired(expiresAt) }` (`now() >= expiresAt`, with `null` never expiring).',
      'Implement `createCache({ maxEntries, defaultTtlMs, clock })` in `js/cache.js` supporting `set`, `get`, `del`, `invalidatePrefix`, `entries`, and `stats` with LRU eviction and TTL pruning.',
      'Implement `createCacheAside(cache, fetcher)` in `js/loader.js` so `getOrLoad(key, ttlMs)` returns cached hits and shares one in-flight promise across concurrent misses.',
    ],
  },

  'js-project-rest-api': {
    paragraphs: [
      'Build a simulated REST API for an issue tracker and test it with the prebuilt request console in `index.html`. Validation and pagination live in `server/validate.js`, request tracing and API-key checks live in `server/middleware.js`, and route handlers live in `server/app.js`.',
      'Keeping validation and middleware separate from route handlers lets you enforce consistent `401` and `422` responses across every endpoint without duplicating checks.',
    ],
    requirements: [
      'Implement `validateIssueInput(body, { partial })` and `parsePagination(query)` in `server/validate.js` (clamping `page >= 1` and `limit` between `1` and `50`).',
      'Implement `requestTracer(logEntries)` and `requireApiKey(expectedKey)` in `server/middleware.js` to attach `x-request-id` and reject missing or invalid `x-api-key` headers with `401`.',
      'Implement `GET /api/issues` (with `status`, `severity`, and pagination), `GET /api/issues/:id`, and API-key-protected `POST`, `PATCH`, and `DELETE` routes in `server/app.js`.',
    ],
  },

  'js-project-parallax-website': {
    paragraphs: [
      'Style a multi-layer parallax showcase in `styles.css`. The page markup (`index.html`) and scroll tracking (`js/scroll.js`, `js/reveal.js`, `js/main.js`) are complete and already connected.',
      'As the user scrolls, JavaScript updates `--scroll-y` and `--scroll-progress` on `#parallax-app`. Using `:root` custom properties lets you drive each layer at a different speed, keep spacing and colors consistent, and disable motion cleanly when `prefers-reduced-motion` is enabled.',
    ],
    requirements: [
      'Define `:root` custom properties for colors, spacing, `z-index` layers, and parallax speeds, and reference them with `var(--...)` in `styles.css`.',
      'Frame `.parallax-stage` (`position: relative` or `sticky`, `overflow: hidden`) and position `.parallax-layer` elements (`position: absolute`, `z-index`) so each layer moves at its own speed using `transform` (`translate3d` or `translateY`) and `--scroll-y`.',
      'Lay out `.story-grid` with CSS Grid or Flexbox and stack it into a single column inside a responsive `@media` breakpoint.',
      'Turn off parallax transforms and transitions inside `@media (prefers-reduced-motion: reduce)`.',
    ],
  },

  'js-project-autocomplete-search': {
    paragraphs: [
      'Build an autocomplete search bar backed by a simulated `/api/search` endpoint in `server/app.js`. Debounce timing lives in `js/debounce.js`, API and match helpers live in `js/search.js`, DOM rendering lives in `js/view.js`, and event coordination lives in `js/main.js`.',
      'Building suggestion items with DOM nodes and `textContent` instead of `innerHTML` keeps user-typed queries safe from script injection, and tracking the latest request ID prevents slow responses from overwriting newer search results.',
    ],
    requirements: [
      'Implement `debounce(fn, delayMs = 250)` in `js/debounce.js` with a `.cancel()` method so pending timers can be cleared on `Escape`, `Clear`, or teardown.',
      'Implement `fetchSuggestions(query)`, `splitMatch(text, query)`, and `nextHighlightIndex(current, key, total)` in `js/search.js` (for example, `splitMatch(\'Async and Await\', \'await\')` returns `{ before: \'Async and \', match: \'Await\', after: \'\' }`).',
      'Implement `renderAutocomplete(elements, state)` in `js/view.js` to render `<li role="option" id="option-0">` items with `<mark>` match highlights and keep `aria-expanded` and `aria-activedescendant` accurate.',
      'In `js/main.js`, debounce `input` events by `SEARCH_DEBOUNCE_MS`, ignore stale async responses, and wire `ArrowDown`, `ArrowUp`, `Enter`, `Escape`, option clicks, and `#search-clear`.',
    ],
  },

  'js-project-image-carousel': {
    paragraphs: [
      'Build an accessible image carousel where pure index math lives in `js/state.js`, DOM updates live in `js/view.js`, and user interactions are wired in `js/main.js`. Keeping the wrapping and swipe math separate from DOM calls makes edge cases like negative indices easy to verify.',
      'Route button clicks, dot indicators, keyboard shortcuts, swipe gestures, and autoplay through a single `goTo(index)` helper so the track transform, `aria-hidden` slides, and live status text stay in sync.',
    ],
    requirements: [
      'Implement `wrapIndex(index, total)`, `nextIndex(current, total)`, `prevIndex(current, total)`, and `swipeDirection(deltaX, threshold = 40)` in `js/state.js` (for example, `wrapIndex(-1, 4)` returns `3` and `swipeDirection(-60)` returns `\'next\'`).',
      'Implement `renderCarousel(elements, state)` in `js/view.js` to shift `track.style.transform` (`translateX(-...)`), update slide `aria-hidden`, toggle dot `.is-active` and `aria-selected`, update `#carousel-status` (`Slide X of N`), and sync `#autoplay-toggle`.',
      'In `js/main.js`, wire `#prev-btn`, `#next-btn`, `#carousel-dots`, keyboard navigation (`ArrowLeft`, `ArrowRight`, `Home`, `End`), and pointer/touch swipe gestures on `#carousel-viewport`.',
      'Support autoplay in `js/main.js` using `setInterval` (`AUTOPLAY_MS`), pausing on `mouseenter` / `focusin`, resuming on `mouseleave` / `focusout`, and clearing the timer when toggled off or destroyed.',
    ],
  },

  'js-project-click-counter': {
    paragraphs: [
      'Build an interactive counter where pure counting rules live in `js/counter.js`, DOM updates live in `js/view.js`, and user events are wired together in `js/main.js`. Keeping the math separate from the page lets you test bounds and step changes without touching the DOM.',
      'Start by rendering the count into `<output id="count">`, then connect the increment, decrement, and reset controls so the UI always reflects the current state.',
    ],
    requirements: [
      'Implement `renderCount(output, count)` in `js/view.js` so `#count` displays the current number instead of `–`.',
      'Implement `increment(count, step = 1)`, `decrement(count, step = 1)`, and `canReset(count)` in `js/counter.js`, clamping values between `MIN` (`0`) and `MAX` (`100`) (for example, `increment(98, 5)` returns `100`).',
      'Add a labelled `<select id="step">` with options `1`, `5`, and `10` in `index.html`.',
      'In `js/main.js`, wire `#increment`, `#decrement`, and `#reset`, disable `#reset` when `canReset(count)` is false, and show `Maximum is 100` or `Minimum is 0` via `renderMessage` in `#message` when a click hits a limit.',
    ],
  },

  'js-project-filtered-list': {
    paragraphs: [
      'Build a live-searchable directory backed by `data/people.json`. Your filtering functions in `js/filters.js` will return new arrays without mutating the loaded data, while `js/format.js` and `js/view.js` handle formatting and rendering.',
      'Combining small single-purpose filters makes it easy to toggle active-only filtering and text search independently.',
    ],
    requirements: [
      'Implement `activeItems(items)` and `itemsMatchingQuery(items, query)` in `js/filters.js` (matching `name` or `role`, case-insensitive and trimmed; a blank query keeps all items).',
      'Combine them in `searchResults(items, { query, activeOnly })` without mutating `items`.',
      'Format each row with `itemLabel(item)` in `js/format.js` (for example, `Ada Lovelace (#1) · Engineer`) and render `<li>` items with `renderResults(list, labels)` in `js/view.js`.',
      'In `js/main.js`, update `state.query` on `input` and `state.activeOnly` on `change`, re-rendering the list or calling `renderEmpty` when nothing matches.',
    ],
  },

  'js-project-http-toolkit': {
    paragraphs: [
      'Build a service health dashboard backed by a simulated client/server boundary. Shared HTTP helpers live in `shared/http.js`, the client request layer and view states live in `client/api.js` and `client/dashboard.js`, and API routes live in `server/app.js`.',
      'Modeling explicit loading, error, empty, and ready states prevents blank screens during async requests, and validating incident reports on the server keeps bad payloads out of storage.',
    ],
    requirements: [
      'Complete `methodIntent(method)` and `statusClass(status)` in `shared/http.js` (`statusClass(204)` → `\'success\'`, `statusClass(404)` → `\'client-error\'`, `statusClass(99)` → `\'invalid\'`).',
      'Implement `buildRequest(method, path, body)` and `requestJson(method, path, body)` in `client/api.js`, and add `GET /api/services/:id` in `server/app.js` (returning `404` with `{ error: "Service not found" }` when missing).',
      'Implement `dashboardState(result)` in `client/dashboard.js` and `refresh()` in `client/main.js` to render loading, error, empty, and ready screens.',
      'Validate and persist new incidents on the server and refresh the dashboard after submission.',
    ],
  },

  'js-project-auth-app': {
    paragraphs: [
      'Build a complete sign-up, sign-in, and protected-resource flow using a simulated server. Validation rules are shared so the client can give immediate feedback while the server remains the authoritative gatekeeper.',
      'Credentials are never stored in plaintext, failed logins return generic errors, and authenticated routes verify opaque session tokens before returning user data.',
    ],
    requirements: [
      'Implement shared credential validation rules for email and password strength.',
      'Register accounts on the server without storing plaintext passwords, and issue session tokens on valid sign-in.',
      'Guard protected routes with token-checking middleware and invalidate sessions on sign-out.',
      'Connect the client sign-up, sign-in, and sign-out forms to the API and update the UI for every session state.',
    ],
  },

  'js-project-crud-app': {
    paragraphs: [
      'Build a reading list application with full create, read, update, and delete endpoints on the simulated server and an interactive client UI. Records are validated at the server boundary before storage.',
      'Returning authoritative records from `POST` and `PATCH` and re-rendering from current state keeps the list, search filter, and form aligned.',
    ],
    requirements: [
      'Validate and normalize incoming book records (`title`, `author`, `status`) before saving.',
      'Support listing, searching, filtering, and single-book lookups on the server.',
      'Handle `POST` (`201 Created`), `PATCH` (`404` on missing IDs, `400` on invalid updates), and `DELETE` routes cleanly.',
      'Wire search, add, inline edit, and delete controls in the client UI.',
    ],
  },

  'js-project-expense-tracker': {
    paragraphs: [
      'Build an expense ledger that avoids floating-point rounding bugs by storing all amounts as integer cents. Form validation, category aggregation, and `localStorage` persistence work together around one update cycle.',
      'Treating saved `localStorage` data as untrusted input ensures the tracker recovers cleanly if stored JSON is missing or malformed.',
    ],
    requirements: [
      'Validate raw form values (description, category, amount) and record valid expenses in whole cents.',
      'Aggregate spending per category and overall using `reduce` without mutating the ledger array.',
      'Render the expense list and category summary totals together after every change.',
      'Support deleting expenses and persisting/restoring the ledger safely via `localStorage`.',
    ],
  },

  'js-project-form-builder': {
    paragraphs: [
      'Build a schema-driven form validator and feedback renderer. Field rules are small pure functions that run across any JSON form definition in one pass, surfacing all field errors together.',
      'Driving fields and error messages from a schema lets you add new fields—such as a password input—in JSON without rewriting validation or rendering logic.',
    ],
    requirements: [
      'Implement `validateEmail` and schema-wide validation so every field is checked in one pass.',
      'Render field-level error messages and a form-level summary when validation fails.',
      'Extend the JSON schema with a password field and display the submitted payload when valid.',
    ],
  },

  'js-project-shopping-cart': {
    paragraphs: [
      'Build Corner Shop: products load from `data/products.json`, money is stored as whole cents (`450` = `$4.50`), and cart helpers in `js/cart.js` always return new arrays instead of mutating existing state.',
      'In `js/pricing.js`, checkout pricing is passed as a strategy object so discount rules can be swapped without changing the checkout logic itself. Finally, `index.html` and `js/main.js` connect product buttons, quantity controls, and promo codes.',
    ],
    requirements: [
      'Complete `addItem(cart, product)`, `subtotalCents(cart)`, and `setQuantity(cart, id, qty)` in `js/cart.js` without mutating `cart` (for example, `subtotalCents([{ priceCents: 450, qty: 2 }])` returns `900`, and `qty <= 0` removes the line).',
      'Complete `percentOff(percent)`, `createCartCheckout(pricing)`, and `pricingForCode(code)` in `js/pricing.js` (`apply(cents)` rounds with `Math.round`).',
      'Add `form#promo-form`, `input#promo-code`, a submit button, and `p#promo-message` to `index.html`.',
      'In `js/main.js`, wire the product `Add` buttons, `−` / `+` quantity buttons (`data-id`, `data-change`), and promo form, rendering cart lines and formatted totals.',
    ],
  },

  'js-project-task-board': {
    paragraphs: [
      'Build a Kanban-style task board backed by a lightweight pub/sub store in `js/store.js`. Keeping tasks in one store with `subscribe` listeners lets the board and `localStorage` persistence react automatically whenever tasks change.',
      'Column lists are derived from the ordered `STATUSES` array (`todo` → `doing` → `done`), and saved `localStorage` data is validated before hydrating the store.',
    ],
    requirements: [
      'Implement `createTaskStore(initial)` in `js/store.js` with `get()`, `set(next)`, and `subscribe(listener)` (returning an unsubscribe function).',
      'Implement `tasksByStatus(tasks, status)`, `nextStatus(status)`, `addTask`, and `moveTask` in `js/tasks.js`.',
      'Complete `cardLabel(task)` and `renderBoard(board, tasks)` in `js/cards.js` to populate each column’s `.cards` list and `.count`.',
      'Wire task creation and delegated `.move` clicks in `js/main.js`, and implement `saveTasks` / `loadTasks` in `js/persist.js` with safe JSON validation.',
    ],
  },

  'js-project-tip-calculator': {
    paragraphs: [
      'Build a tip and bill-splitting calculator with pure calculation and validation helpers in `js/calc.js`, DOM rendering in `js/receipt.js`, and live form wiring in `js/main.js`.',
      'Validating inputs at the boundary—rejecting non-finite numbers, negative bills, or out-of-range tip rates—keeps `NaN` values from ever reaching the receipt.',
    ],
    requirements: [
      'Complete `calculateTotal(bill, tipRate)`, `validateTipInputs(bill, tipRate)`, `tipBreakdown(bill, tipRate)`, `validatePeople(people)`, and `splitTotal(total, people)` in `js/calc.js` (for example, `tipBreakdown(20, 0.2)` returns `{ tip: 4, total: 24 }`).',
      'Complete `renderReceipt(container, breakdown)` in `js/receipt.js` using `formatMoney` to render `#tip-amount`, `#tip-total`, and `#per-person` (when splitting among 2+ people).',
      'Add `<input id="people" type="number" min="1" value="1">` with a label in `index.html`.',
      'In `js/main.js`, implement `update()` to validate inputs, show errors when invalid, and render the live receipt.',
    ],
  },
}
