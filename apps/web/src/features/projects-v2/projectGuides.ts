export interface ProjectGuideContent {
  paragraphs: string[]
  requirements: string[]
}

export const PROJECT_GUIDES: Record<string, ProjectGuideContent> = {
  'js-project-chat-widget': {
    paragraphs: [
      'Build a support chat with a simulated API. Put message rules in `shared/messages.js`, API routes in `server/app.js`, page rendering in `client/view.js`, and event handling in `client/main.js`.',
      'Show each message as soon as it is sent, then mark it failed if the request does not succeed. Show the typing indicator and unread count when the panel is minimized.',
    ],
    requirements: [
      'Implement `validateMessageText(text)` and `createAssistantReply(userText)` in `shared/messages.js` (trimming text and rejecting empty or > 300 character messages).',
      'Implement `GET /api/messages` and `POST /api/messages` (`201` on valid messages, `422` on invalid input) in `server/app.js`.',
      'Implement `renderChatView(elements, state)` in `client/view.js` using `textContent` and `mountChatWidget(root, options)` in `client/main.js` to handle history loading, optimistic sends, typing timers (`REPLY_DELAY_MS`), failed state, and unread counts.',
    ],
  },

  'js-project-delivery-tracker': {
    paragraphs: [
      'Build a shipment tracker from small classes. `js/api-client.js` calls the simulated API, `js/store.js` holds the search state, `js/search.js` runs searches, and `js/detail-panel.js` shows one shipment. `js/main.js` is the only file that creates these objects and passes each one the dependencies it needs.',
      'Every object that starts work must also stop it. A new search cancels the previous request. When you pick another shipment or close the panel, the panel removes its listeners, cancels its request and stops refreshing.',
    ],
    requirements: [
      'Complete `ShipmentApi` in `js/api-client.js`: keep the injected `fetch` private, pass each request\'s `signal` through, and throw an `ApiError` with the status for error responses.',
      'Complete `TrackerStore` in `js/store.js`: keep the state private and frozen, return an unsubscribe function from `subscribe`, skip updates that change nothing, and notify listeners from a copy of the list.',
      'Complete `ShipmentSearch` in `js/search.js`: abort the previous request, ignore `AbortError` and results from older searches, and show real failures.',
      'Complete `ShipmentPanel` in `js/detail-panel.js`: guard `start()`, make `dispose()` safe to call twice, use one `AbortController` for the listeners, and schedule refreshes with the injected scheduler. Then, in `js/main.js`, dispose the old panel before opening a new one, and release everything in the app\'s `dispose()`.',
    ],
  },

  'js-project-safe-rendering': {
    paragraphs: [
      'Build a comment renderer that formats user text without `innerHTML`. `js/urls.js` checks link destinations, `js/tokens.js` identifies supported formatting, and `js/render.js` builds the page elements.',
      'Treat unsupported input as text. Use `textContent` for comments and create links only after `sanitizeUrl` approves their destinations.',
    ],
    requirements: [
      'Implement `sanitizeUrl(rawUrl)` in `js/urls.js` to strip control characters and allow only `http:`, `https:`, `mailto:`, and single-slash relative paths.',
      'Implement `parseInlineTokens(text)` in `js/tokens.js` returning `{ type: \'text\' | \'code\' | \'link\', ... }` objects without HTML parsing.',
      'Implement `renderSafeComment(container, { author, body })` in `js/render.js` using `document.createElement` and `textContent`, falling back to plain text when `sanitizeUrl` rejects a link.',
    ],
  },

  'js-project-document-db': {
    paragraphs: [
      'Build a small in-memory document database and inspect it with the UI in `index.html`. Put query matching and field selection in `js/matcher.js`, collection storage and ID checks in `js/collection.js`, and joins in `js/database.js`.',
      'Copy documents when saving and returning them so callers cannot change stored records. Make `lookup()` join records without changing either collection.',
    ],
    requirements: [
      'Implement `getByPath(obj, path)`, `matchesQuery(doc, query)`, and `projectDoc(doc, projection)` in `js/matcher.js` (supporting dot paths, `$eq`, `$gt`, `$gte`, `$lt`, `$lte`, `$in`, `$contains`, and inclusion/exclusion projections).',
      'Implement `createCollection(name, initialDocs)` in `js/collection.js` with cloned storage, auto-generated or unique `_id` enforcement, `find` (with `sort`, `limit`, `projection`), `updateOne` (`$set`), and `deleteOne`.',
      'Implement `createDatabase()` in `js/database.js` to manage named collections and join documents across collections with `lookup(sourceDocs, { from, localField, foreignField, as })`.',
    ],
  },

  'js-project-caching-service': {
    paragraphs: [
      'Build an in-memory cache and inspect it with the UI in `index.html`. Put time checks in `js/clock.js`, expiration and size limits in `js/cache.js`, and data fetching in `js/loader.js`.',
      'Use a controllable clock to test expiration without waiting. When several requests need the same missing value at once, reuse one fetch instead of starting duplicates.',
    ],
    requirements: [
      'Implement `createClock(nowFn)` in `js/clock.js` returning `{ now(), isExpired(expiresAt) }` (`now() >= expiresAt`, with `null` never expiring).',
      'Implement `createCache({ maxEntries, defaultTtlMs, clock })` in `js/cache.js` supporting `set`, `get`, `del`, `invalidatePrefix`, `entries`, and `stats` with LRU eviction and TTL pruning.',
      'Implement `createCacheAside(cache, fetcher)` in `js/loader.js` so `getOrLoad(key, ttlMs)` returns cached hits and shares one in-flight promise across concurrent misses.',
    ],
  },

  'js-project-rest-api': {
    paragraphs: [
      'Build a simulated issue-tracker API and test it with the request console in `index.html`. Put validation and pagination in `server/validate.js`, request IDs and API-key checks in `server/middleware.js`, and routes in `server/app.js`.',
      'Use middleware to add a request ID and check the API key before protected routes run. Return `401` for a missing or invalid key and `422` for invalid issue data.',
    ],
    requirements: [
      'Implement `validateIssueInput(body, { partial })` and `parsePagination(query)` in `server/validate.js` (clamping `page >= 1` and `limit` between `1` and `50`).',
      'Implement `requestTracer(logEntries)` and `requireApiKey(expectedKey)` in `server/middleware.js` to attach `x-request-id` and reject missing or invalid `x-api-key` headers with `401`.',
      'Implement `GET /api/issues` (with `status`, `severity`, and pagination), `GET /api/issues/:id`, and API-key-protected `POST`, `PATCH`, and `DELETE` routes in `server/app.js`.',
    ],
  },

  'js-project-parallax-website': {
    paragraphs: [
      'Style the existing multi-layer page in `styles.css`. The HTML and scroll tracking in `js/scroll.js`, `js/reveal.js`, and `js/main.js` are already complete.',
      'JavaScript writes scroll values to CSS custom properties on `#parallax-app`. Use those values to move layers at different speeds, share colors and spacing, and turn off movement for people who prefer reduced motion.',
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
      'Build search suggestions from the simulated `/api/search` endpoint. `js/debounce.js` controls when searches run, `js/search.js` fetches and matches results, `js/view.js` renders suggestions, and `js/main.js` handles events.',
      'Build suggestions with DOM elements and `textContent`, not `innerHTML`, so typed text stays text. Track requests so a late response from an older search cannot replace newer results.',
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
      'Build an image carousel that works with mouse, keyboard, touch, and screen readers. Put slide calculations in `js/state.js`, page updates in `js/view.js`, and event handling in `js/main.js`.',
      'Send every navigation action through `goTo(index)`. This keeps the visible slide, selected dot, and screen-reader message in sync. Start, pause, and stop autoplay in `js/main.js`.',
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
      'Build an interactive counter. Put the minimum, maximum, and step rules in `js/counter.js`, page updates in `js/view.js`, and event handling in `js/main.js`. Keeping the calculations out of the page makes them easier to test.',
      'Show the starting count, then connect the increment, decrement, reset, and step controls. Update the count, limit message, and Reset button after each action.',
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
      'Build a searchable directory from `data/people.json`. Put filtering in `js/filters.js`, row formatting in `js/format.js`, and page updates in `js/view.js`.',
      'Let people search by name or role and optionally show only active entries. Apply both filters without changing the original list.',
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
      'Build a service health dashboard that uses a simulated API. Put shared HTTP helpers in `shared/http.js`, requests in `client/api.js`, display states in `client/dashboard.js`, and routes in `server/app.js`.',
      'Show loading, error, empty, and ready states while requests run. Check incident data on the server before saving it.',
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
      'Build account registration, sign-in, protected notes, and sign-out with a simulated server. Share validation rules so the client can give early feedback and the server can check every request.',
      'Store password hashes, never passwords. Use the same error for every failed sign-in, and require a valid session token before returning notes.',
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
      'Build a reading list with create, read, update, and delete routes on the simulated server and an interactive client. Check and standardize book fields on the server before saving them.',
      'After creating or editing a book, use the record returned by the API to update the list. This keeps the search and selection in sync with saved data.',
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
      'Build an expense ledger that stores amounts as integer cents to avoid rounding errors. Validate entries, calculate category totals, and save the ledger in `localStorage`.',
      'Check saved data before loading it. Handle missing or invalid JSON so the tracker can still open.',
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
      'Build a form from a JSON schema and show validation feedback. Keep field rules reusable so one pass can check every field and show all errors.',
      'Add fields to the schema instead of rewriting the renderer. The password field shows how one schema change adds a control and its validation rule.',
    ],
    requirements: [
      'Implement `validateEmail` and schema-wide validation so every field is checked in one pass.',
      'Render field-level error messages and a form-level summary when validation fails.',
      'Extend the JSON schema with a password field and display the submitted payload when valid.',
    ],
  },

  'js-project-shopping-cart': {
    paragraphs: [
      'Build Corner Shop with products from `data/products.json`. Store prices as cents (`450` means `$4.50`), and have cart helpers in `js/cart.js` return new arrays instead of changing the existing cart.',
      'Use the pricing strategy in `js/pricing.js` to apply different discounts without changing checkout. Connect product buttons, quantity controls, and promo codes in `index.html` and `js/main.js`.',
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
      'Build a task board with a shared store in `js/store.js`. When tasks change, notify listeners so the board and `localStorage` can update.',
      'Build columns from the ordered statuses (`todo` → `doing` → `done`). Check saved data before loading it, and use the starter tasks if the saved data is invalid.',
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
      'Build a tip and bill-splitting calculator. Put validation and calculations in `js/calc.js`, receipt rendering in `js/receipt.js`, and form handling in `js/main.js`.',
      'Check form values before calculating. Reject values that are not finite numbers, negative bills, and tip rates outside 0 to 1 so invalid totals do not appear.',
    ],
    requirements: [
      'Complete `calculateTotal(bill, tipRate)`, `validateTipInputs(bill, tipRate)`, `tipBreakdown(bill, tipRate)`, `validatePeople(people)`, and `splitTotal(total, people)` in `js/calc.js` (for example, `tipBreakdown(20, 0.2)` returns `{ tip: 4, total: 24 }`).',
      'Complete `renderReceipt(container, breakdown)` in `js/receipt.js` using `formatMoney` to render `#tip-amount`, `#tip-total`, and `#per-person` (when splitting among 2+ people).',
      'Add `<input id="people" type="number" min="1" value="1">` with a label in `index.html`.',
      'In `js/main.js`, implement `update()` to validate inputs, show errors when invalid, and render the live receipt.',
    ],
  },
}
