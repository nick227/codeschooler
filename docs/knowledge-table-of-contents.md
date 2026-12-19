# Knowledge Curriculum Table of Contents

This is a navigable index of the live Knowledge library. The source of truth is [`content/knowledge/subjects.yaml`](../content/knowledge/subjects.yaml), which assigns focused lessons to subjects and reading topics.

## Curriculum overview

- Subjects: 19
- Reading topics: 69
- Published lessons: 292
- Practice and review sets: 91
- Quiz questions: 883
- Coverage: every lesson file is published and linked exactly once from the subject library
- Legacy practice sets remain available as question storage for Interview and Learn integrations even where the catalog no longer presents them as primary teaching units
- `Introduction to JavaScript` is pinned first in the Knowledge catalog; all remaining subjects keep alphabetical display order

## Source layout

- [`subjects.yaml`](../content/knowledge/subjects.yaml) - subject, topic and recommended reading order
- [`lessons/`](../content/knowledge/lessons/) - focused Knowledge lesson modules
- [`javascript/`](../content/knowledge/javascript/) - quiz and review set question bank
- [`assets/`](../content/knowledge/assets/) - registered illustrations and diagrams

## Subjects and lessons

### 1. Introduction to JavaScript

**javascript.introduction** - The programming foundations and JavaScript skills every beginner needs before tackling code.

3 topics, 17 lessons

#### What Programming Actually Is

Core mental models for instructions, data, input, output and reading code.

- [**What a program is**](../content/knowledge/lessons/intro-what-a-program-is.yaml) (`intro-what-a-program-is`) - beginner
  - A program gives a computer instructions to follow in a defined order.
- [**Input, process, and output**](../content/knowledge/lessons/intro-input-process-output.yaml) (`intro-input-process-output`) - beginner
  - Programs receive information, work with it, and produce a result.
- [**How programs hold onto things**](../content/knowledge/lessons/intro-data-and-memory.yaml) (`intro-data-and-memory`) - beginner
  - Names help a program refer to values it needs while it runs.
- [**Trace a program before you run it**](../content/knowledge/lessons/intro-reading-before-writing.yaml) (`intro-reading-before-writing`) - beginner
  - Follow each instruction and record the values before running or changing code.

#### JavaScript and the Browser

Where JavaScript runs, how a browser page is organized, and how people interact with it.

- [**Where JavaScript runs**](../content/knowledge/lessons/js-intro-where-it-runs.yaml) (`js-intro-where-it-runs`) - beginner
  - Browsers and Node.js run JavaScript and provide different features.
- [**Statements and expressions**](../content/knowledge/lessons/js-intro-statements-and-expressions.yaml) (`js-intro-statements-and-expressions`) - beginner
  - JavaScript statements perform actions, while expressions produce values.
- [**Reading JavaScript punctuation**](../content/knowledge/lessons/js-intro-syntax-as-grammar.yaml) (`js-intro-syntax-as-grammar`) - beginner
  - Common punctuation shows how JavaScript code is grouped and what it does.
- [**Your first feedback loop**](../content/knowledge/lessons/js-intro-feedback-loop.yaml) (`js-intro-feedback-loop`) - beginner
  - Run a program, compare its result with your prediction, and use errors as clues.
- [**How a browser page is put together**](../content/knowledge/lessons/js-intro-browser-page.yaml) (`js-intro-browser-page`) - beginner
  - HTML describes page content, CSS styles it, and browser JavaScript adds behavior.
- [**How people interact with a page**](../content/knowledge/lessons/js-intro-browser-events.yaml) (`js-intro-browser-events`) - beginner
  - The browser reports actions such as clicks, typing and form submission as events.
- [**Forms and fields**](../content/knowledge/lessons/js-intro-form-fields.yaml) (`js-intro-form-fields`) - beginner
  - Forms collect information through labeled controls such as text fields, checkboxes and selects.
- [**Making small, safe changes**](../content/knowledge/lessons/js-intro-how-code-changes.yaml) (`js-intro-how-code-changes`) - beginner
  - Make one small change, run the code, and check whether it fixed the problem.

#### Real-World Software

How browser clients communicate with servers and how developers build, diagnose, and learn real applications.

- [**Client and server**](../content/knowledge/lessons/intro-client-and-server.yaml) (`intro-client-and-server`) - beginner
  - A browser client sends a request; a server processes it and sends back a response.
- [**How a web app works end to end**](../content/knowledge/lessons/intro-how-a-web-app-works.yaml) (`intro-how-a-web-app-works`) - beginner
  - Follow a form value through a browser, a server and a database, then back to the page.
- [**Find the cause of a problem**](../content/knowledge/lessons/intro-errors-are-normal.yaml) (`intro-errors-are-normal`) - beginner
  - Reproduce a problem, read the error, and check where the result first differs.
- [**Tools professionals use**](../content/knowledge/lessons/intro-how-developers-work.yaml) (`intro-how-developers-work`) - beginner
  - Editors, browser tools, Git and tests help developers understand and check their work.
- [**Your roadmap through CodeSchooler**](../content/knowledge/lessons/intro-using-codeschooler.yaml) (`intro-using-codeschooler`) - beginner
  - Use Knowledge to understand, Learn to code, Projects to build and Interview to explain your reasoning.

### 2. Web & HTTP

**engineering.http** - How browsers and servers talk: requests, responses, URLs and the code that routes them.

3 topics, 13 lessons

#### Requests and responses

What a request asks for, what a response reports, and how client code should react.

- [**HTTP methods**](../content/knowledge/lessons/http-methods-and-status.yaml) (`http-methods-and-status`) - beginner
  - What each request method means, and why only GET is safe.
- [**Retrying requests safely**](../content/knowledge/lessons/http-retries.yaml) (`http-retries`) - beginner
  - Which requests can be sent twice, idempotency keys, and waiting between attempts.
- [**Status code classes**](../content/knowledge/lessons/http-status-classes.yaml) (`http-status-classes`) - beginner
  - What the first digit of a status code tells the client.
- [**Choosing a precise status code**](../content/knowledge/lessons/http-choosing-status.yaml) (`http-choosing-status`) - beginner
  - 201, 204, 409, and the difference between 401 and 403.
- [**Handling responses with fetch**](../content/knowledge/lessons/fetch-and-status.yaml) (`fetch-and-status`) - beginner
  - Why fetch resolves on 404 and 500, and what a page should show when a request fails.

#### Addressing and routing

How a URL names a resource and how a server turns it into a handler call.

- [**Parts of a URL**](../content/knowledge/lessons/urls-queries-and-routing.yaml) (`urls-queries-and-routing`) - beginner
  - Which part of a URL names the resource, which shapes the response, and which never leaves the browser.
- [**Query strings**](../content/knowledge/lessons/query-strings.yaml) (`query-strings`) - beginner
  - Query values are encoded text: build them with URLSearchParams and convert numbers yourself.
- [**Routes: a method and a path**](../content/knowledge/lessons/http-routes.yaml) (`http-routes`) - beginner
  - How a server router picks a handler, and when to answer 404 or 405.
- [**Path parameters and route order**](../content/knowledge/lessons/route-order.yaml) (`route-order`) - beginner
  - Why a parameter route can swallow a fixed path, and how to order routes.

#### Caching, cookies and security

What browsers store, what they send, and the attacks that exploit both.

- [**Caching responses**](../content/knowledge/lessons/http-caching.yaml) (`http-caching`) - intermediate
  - Cache-Control, revalidation with ETags, and caching built files for a year.
- [**Cookies and sessions**](../content/knowledge/lessons/cookies-and-sessions.yaml) (`cookies-and-sessions`) - intermediate
  - How a server remembers who you are, and the attributes that keep that cookie safe.
- [**Origins and CORS**](../content/knowledge/lessons/cors.yaml) (`cors`) - intermediate
  - Why the browser blocks some cross-origin calls, and how an API grants access.
- [**XSS and CSRF**](../content/knowledge/lessons/xss-and-csrf.yaml) (`xss-and-csrf`) - intermediate
  - The two classic browser attacks: running script in your page, and borrowing your user's cookies.

### 3. Backend

**engineering.backend** - Building reliable servers and APIs with Node.js.

3 topics, 13 lessons

#### Building APIs with Node.js

From the runtime to authentication and error handling.

- [**How Node.js runs a server**](../content/knowledge/lessons/node-runtime.yaml) (`node-runtime`) - intermediate
  - JavaScript outside the browser: one thread serving many requests, and what blocks it.
- [**Routing and middleware**](../content/knowledge/lessons/backend-routing-middleware.yaml) (`backend-routing-middleware`) - intermediate
  - How a request passes through middleware to a route handler, and why order matters.
- [**Validating requests**](../content/knowledge/lessons/backend-validating-requests.yaml) (`backend-validating-requests`) - intermediate
  - Treating every request as untrusted: schemas, status codes and accepting only known fields.
- [**Configuration and environment variables**](../content/knowledge/lessons/backend-configuration.yaml) (`backend-configuration`) - intermediate
  - Keeping settings and secrets out of the code, and failing fast when they are missing.
- [**Authentication and authorization**](../content/knowledge/lessons/backend-authentication.yaml) (`backend-authentication`) - intermediate
  - Proving who a user is, deciding what they may do, and storing passwords safely.
- [**Handling errors in a server**](../content/knowledge/lessons/backend-errors-and-logs.yaml) (`backend-errors-and-logs`) - intermediate
  - Async errors in handlers, safe error responses, and logs you can trace.

#### Data and files

Connections, migrations, uploads and streams.

- [**Database connections and pools**](../content/knowledge/lessons/backend-database-connections.yaml) (`backend-database-connections`) - intermediate
  - Reusing connections with a pool, and the bugs caused by opening one per request.
- [**Schema migrations**](../content/knowledge/lessons/backend-migrations.yaml) (`backend-migrations`) - intermediate
  - Changing the database structure through versioned, reviewed migration files.
- [**Handling file uploads**](../content/knowledge/lessons/backend-file-uploads.yaml) (`backend-file-uploads`) - intermediate
  - Accepting uploads safely: size limits, type checks and storing files outside the server.
- [**Streams for large data**](../content/knowledge/lessons/backend-streams.yaml) (`backend-streams`) - intermediate
  - Processing files and responses piece by piece instead of loading them into memory.

#### Production servers

Rate limits, webhooks, health checks and shutdown.

- [**Rate limiting**](../content/knowledge/lessons/backend-rate-limiting.yaml) (`backend-rate-limiting`) - intermediate
  - Capping how often a client can call an endpoint, to stop abuse and protect capacity.
- [**Receiving webhooks**](../content/knowledge/lessons/backend-webhooks.yaml) (`backend-webhooks`) - intermediate
  - Verifying signatures, responding quickly and handling duplicate deliveries.
- [**Health checks and graceful shutdown**](../content/knowledge/lessons/backend-graceful-shutdown.yaml) (`backend-graceful-shutdown`) - intermediate
  - Letting the platform know when a server is ready, and finishing requests before it stops.

### 4. Fundamentals

**javascript.fundamentals** - Values, decisions and functions: the core of JavaScript.

3 topics, 13 lessons

#### Values

Variables, numbers, strings and conversions.

- [**Variables hold values**](../content/knowledge/lessons/js-variables.yaml) (`js-variables`) - beginner
  - How variables refer to values, how assignment works, and when to use let or const.
- [**Numbers, strings and equality**](../content/knowledge/lessons/js-numbers-and-strings.yaml) (`js-numbers-and-strings`) - beginner
  - Why "2" + 3 is "23", why "10" sorts before "9", and why === is the comparison to use.
- [**Arithmetic, remainders and rounding**](../content/knowledge/lessons/js-arithmetic-and-math.yaml) (`js-arithmetic-and-math`) - beginner
  - Operators, precedence, the % operator and the Math rounding functions.
- [**Template literals and building strings**](../content/knowledge/lessons/js-template-literals.yaml) (`js-template-literals`) - beginner
  - Inserting values into text with backticks, and multi-line strings.
- [**Converting between types**](../content/knowledge/lessons/js-type-conversion.yaml) (`js-type-conversion`) - beginner
  - Number, parseInt, String and Boolean, and what happens with values that do not convert.
- [**null and undefined**](../content/knowledge/lessons/js-null-and-undefined.yaml) (`js-null-and-undefined`) - beginner
  - Two ways of saying "no value", where each comes from, and how to check for them.

#### Decisions

Branching and truthiness.

- [**Choosing a branch with if and else**](../content/knowledge/lessons/js-if-else.yaml) (`js-if-else`) - beginner
  - How if, else if and else pick exactly one path through your code.
- [**Truthy, falsy and combining conditions**](../content/knowledge/lessons/js-truthiness.yaml) (`js-truthiness`) - beginner
  - Which values count as false in a condition, and how && and \|\| combine tests.

#### Functions

Parameters, return values, scope, callbacks and promises.

- [**Parameters, arguments and defaults**](../content/knowledge/lessons/js-function-parameters.yaml) (`js-function-parameters`) - beginner
  - What happens when a function receives too few or too many arguments, and default values.
- [**Returning a value**](../content/knowledge/lessons/js-return-values.yaml) (`js-return-values`) - beginner
  - The difference between printing and returning, and why arrow functions with braces need return.
- [**Scope and closures**](../content/knowledge/lessons/js-scope-and-closures.yaml) (`js-scope-and-closures`) - beginner
  - Where a variable can be seen, what shadowing does, and how a function remembers the variables around it.
- [**Passing functions as callbacks**](../content/knowledge/lessons/js-callbacks.yaml) (`js-callbacks`) - beginner
  - Handing a function over to be called later, and the save versus save() mistake.
- [**Promises and await**](../content/knowledge/lessons/js-promises-and-await.yaml) (`js-promises-and-await`) - beginner
  - What a promise is, why then callbacks run later, and where await is allowed.

### 5. Control Flow

**javascript.control_flow** - Loops, branches and the paths code takes.

3 topics, 13 lessons

#### Loops

Repeating work, choosing loop bounds and searching.

- [**Counting loops and running totals**](../content/knowledge/lessons/js-counting-loops.yaml) (`js-counting-loops`) - beginner
  - How a for loop's counter moves, where it stops, and how to build a total.
- [**while loops**](../content/knowledge/lessons/js-while-loops.yaml) (`js-while-loops`) - beginner
  - Repeating until a condition changes, when you do not know the number of steps in advance.
- [**Stopping and skipping with break and continue**](../content/knowledge/lessons/js-break-and-continue.yaml) (`js-break-and-continue`) - beginner
  - Leave a loop early once you have what you need, or skip one item and carry on.
- [**for...of versus for...in**](../content/knowledge/lessons/js-for-of-and-for-in.yaml) (`js-for-of-and-for-in`) - beginner
  - Which loop gives you values, which gives you keys, and which to use for arrays.
- [**Loop boundaries and off-by-one errors**](../content/knowledge/lessons/js-off-by-one.yaml) (`js-off-by-one`) - beginner
  - Getting the first and last pass right: < versus <=, and indexes that start at 0.
- [**Nested loops**](../content/knowledge/lessons/js-nested-loops.yaml) (`js-nested-loops`) - beginner
  - A loop inside a loop: combinations, grids, and what break really exits.
- [**Searching and tracking with loops**](../content/knowledge/lessons/js-searching-with-loops.yaml) (`js-searching-with-loops`) - beginner
  - Finding the largest value, the first match, or whether anything matched.
- [**Changing an array while looping over it**](../content/knowledge/lessons/js-changing-arrays-in-loops.yaml) (`js-changing-arrays-in-loops`) - beginner
  - Why removing items inside a forward loop skips some, and safer alternatives.

#### Branching

Choosing between values and paths clearly.

- [**switch statements and lookup objects**](../content/knowledge/lessons/js-switch.yaml) (`js-switch`) - beginner
  - Choosing between many fixed values, fall-through, and when an object is simpler.
- [**Conditional expressions: ?:, ?? and ?.**](../content/knowledge/lessons/js-conditional-expressions.yaml) (`js-conditional-expressions`) - beginner
  - Choosing values inline with the ternary operator, defaults with ??, and safe access with ?.
- [**Guard clauses and early returns**](../content/knowledge/lessons/js-guard-clauses.yaml) (`js-guard-clauses`) - beginner
  - Handling special cases first so the main logic stays flat and readable.

#### Errors and recursion

Control that jumps: thrown errors and functions calling themselves.

- [**try, catch and finally**](../content/knowledge/lessons/js-try-catch-finally.yaml) (`js-try-catch-finally`) - beginner
  - How control moves when an error is thrown, and code that must run either way.
- [**Recursion**](../content/knowledge/lessons/js-recursion-basics.yaml) (`js-recursion-basics`) - beginner
  - Functions that call themselves to handle nested data, and the base case that stops them.

### 6. Collections

**javascript.collections** - Arrays, objects, maps, sets and simple data structures.

4 topics, 13 lessons

#### Arrays

Indexes, adding and removing, and transforming arrays.

- [**Array indexes and length**](../content/knowledge/lessons/js-array-indexes.yaml) (`js-array-indexes`) - beginner
  - Counting positions from 0, what length really measures, and reading past the end.
- [**Adding and removing array items**](../content/knowledge/lessons/js-adding-and-removing.yaml) (`js-adding-and-removing`) - beginner
  - push, pop, shift, unshift, slice and splice, and which ones change the array.
- [**Transforming arrays with map, filter and reduce**](../content/knowledge/lessons/js-map-filter-reduce.yaml) (`js-map-filter-reduce`) - beginner
  - Three methods that cover most array work, and what each one returns.

#### Objects, maps and sets

Keyed data and nested structures.

- [**Reading object properties**](../content/knowledge/lessons/js-object-properties.yaml) (`js-object-properties`) - beginner
  - When to use dot notation, when you need brackets, and what a missing property gives you.
- [**Maps and sets**](../content/knowledge/lessons/js-maps-and-sets.yaml) (`js-maps-and-sets`) - beginner
  - Fast lookups by key or by value, and the get versus has distinction.
- [**Working with nested data**](../content/knowledge/lessons/js-nested-data.yaml) (`js-nested-data`) - beginner
  - Reading arrays of objects and objects inside objects, as APIs return them.

#### Grids

Two-dimensional data.

- [**Grids as arrays of rows**](../content/knowledge/lessons/js-grids.yaml) (`js-grids`) - beginner
  - How a two-dimensional grid is stored, which index comes first, and what a grid's shape is.
- [**Transposing and rotating a grid**](../content/knowledge/lessons/js-transpose-and-rotate.yaml) (`js-transpose-and-rotate`) - intermediate
  - Swapping rows with columns, why shape decides whether you can work in place, and rotation in two steps.
- [**Grids as graphs**](../content/knowledge/lessons/js-grid-graphs.yaml) (`js-grid-graphs`) - intermediate
  - Treating neighbouring cells as connected, and flooding to count separate regions.

#### Data structures

Stacks, queues, linked lists and trees.

- [**Stacks**](../content/knowledge/lessons/js-stacks.yaml) (`js-stacks`) - intermediate
  - Last in, first out, built on an array, and keeping the minimum available in constant time.
- [**Queues**](../content/knowledge/lessons/js-queues.yaml) (`js-queues`) - intermediate
  - First in, first out: processing work in arrival order.
- [**Linked lists**](../content/knowledge/lessons/js-linked-lists.yaml) (`js-linked-lists`) - intermediate
  - Nodes joined by next pointers, dummy heads, and finding a cycle with two pointers.
- [**Binary trees and search trees**](../content/knowledge/lessons/js-binary-trees.yaml) (`js-binary-trees`) - intermediate
  - Nodes with two children, root-to-leaf paths, and the ordering rule a search tree must keep.

### 7. Async

**javascript.async** - How JavaScript waits: the event loop, promises and async functions.

3 topics, 19 lessons

#### Waiting without blocking

The event loop and errors in async code.

- [**The event loop**](../content/knowledge/lessons/js-event-loop.yaml) (`js-event-loop`) - intermediate
  - Why JavaScript runs one thing at a time, and the order in which waiting callbacks get their turn.
- [**Handling errors with async and await**](../content/knowledge/lessons/js-async-errors.yaml) (`js-async-errors`) - intermediate
  - How a rejected promise becomes an exception at await, and where to catch it.

#### Coordinating async work

Sequential and concurrent awaits, async loops, promise chains and the combinators.

- [**Sequential and concurrent execution**](../content/knowledge/lessons/js-sequential-and-concurrent.yaml) (`js-sequential-and-concurrent`) - intermediate
  - Awaiting one request after another versus starting them together, and when each is right.
- [**Async callbacks and iteration**](../content/knowledge/lessons/js-async-iteration.yaml) (`js-async-iteration`) - intermediate
  - Why forEach and filter do not wait for async callbacks, and the loops that do.
- [**Promise return values and chaining**](../content/knowledge/lessons/js-promise-chains.yaml) (`js-promise-chains`) - intermediate
  - What then, catch and async functions return, and how values flow down a chain.
- [**Promise.all()**](../content/knowledge/lessons/js-promise-all.yaml) (`js-promise-all`) - intermediate
  - Running independent work concurrently and waiting for every result, or the first failure.
- [**Promise.allSettled()**](../content/knowledge/lessons/js-promise-allsettled.yaml) (`js-promise-allsettled`) - intermediate
  - Waiting for every outcome, success or failure, when partial results are still useful.
- [**Promise.race() and Promise.any()**](../content/knowledge/lessons/js-promise-race-and-any.yaml) (`js-promise-race-and-any`) - intermediate
  - Taking the first outcome or the first success: time limits and fallback sources.

#### Requests in practice

Fetching, cancelling, retrying and pacing requests in real interfaces.

- [**Fetching API responses**](../content/knowledge/lessons/js-fetching-responses.yaml) (`js-fetching-responses`) - intermediate
  - What fetch resolves and rejects for, and turning HTTP errors into errors your code handles.
- [**Cancellation and timeouts**](../content/knowledge/lessons/js-cancellation-and-timeouts.yaml) (`js-cancellation-and-timeouts`) - intermediate
  - Requesting cancellation, setting time limits and handling their different outcomes.
- [**Lifecycle and teardown**](../content/knowledge/lessons/js-lifecycle-and-teardown.yaml) (`js-lifecycle-and-teardown`) - intermediate
  - Manage resources from initialization through disposal.
- [**Loading and error states**](../content/knowledge/lessons/js-loading-and-error-states.yaml) (`js-loading-and-error-states`) - intermediate
  - Tracking request status, clearing loading indicators and preventing accidental duplicate submissions.
- [**Retry strategies and backoff**](../content/knowledge/lessons/js-retry-and-backoff.yaml) (`js-retry-and-backoff`) - intermediate
  - Which failures to retry, how long to wait between attempts, and when retrying is dangerous.
- [**Race conditions and stale responses**](../content/knowledge/lessons/js-stale-responses.yaml) (`js-stale-responses`) - intermediate
  - Responses arrive out of order: keeping the screen in step with the newest request.
- [**Objects that own their requests**](../content/knowledge/lessons/js-owning-in-flight-requests.yaml) (`js-owning-in-flight-requests`) - intermediate
  - Cancel previous requests and apply only the current result.
- [**Debouncing**](../content/knowledge/lessons/js-debouncing.yaml) (`js-debouncing`) - intermediate
  - Waiting for a pause before acting: autocomplete, validation and autosave.
- [**Throttling**](../content/knowledge/lessons/js-throttling.yaml) (`js-throttling`) - intermediate
  - Running at most once per interval during continuous activity, and how that differs from debouncing.
- [**Limiting concurrent requests**](../content/knowledge/lessons/js-limiting-concurrency.yaml) (`js-limiting-concurrency`) - intermediate
  - Running a long list of requests a few at a time with a worker pool.
- [**Polling**](../content/knowledge/lessons/js-polling.yaml) (`js-polling`) - intermediate
  - Checking for updates on a schedule without overlapping requests, wasted work or endless retries.

### 8. Modern JS

**javascript.modern_es6** - The modern syntax and built-ins used in everyday JavaScript.

4 topics, 17 lessons

#### Working with data

Unpacking, copying and sharing objects and arrays.

- [**Destructuring and default values**](../content/knowledge/lessons/js-destructuring.yaml) (`js-destructuring`) - beginner
  - Unpacking properties into variables, and exactly when a default applies.
- [**References, spread and shallow copies**](../content/knowledge/lessons/js-references-and-copies.yaml) (`js-references-and-copies`) - intermediate
  - Why two variables can share one array, and how far a spread copy really goes.
- [**this, methods and arrow functions**](../content/knowledge/lessons/js-this-and-arrows.yaml) (`js-this-and-arrows`) - intermediate
  - How a call decides what this means, why passing a method loses it, and how arrows differ.

#### Everyday modern JavaScript

Spread and rest, modules, object entries, Intl, strings and regular expressions.

- [**Spread and rest**](../content/knowledge/lessons/js-spread-and-rest.yaml) (`js-spread-and-rest`) - intermediate
  - Gathering the rest of the values, spreading them back out, and which object property wins.
- [**Modules: imports and exports**](../content/knowledge/lessons/js-modules.yaml) (`js-modules`) - intermediate
  - Named and default exports, and the code that runs when a module is imported.
- [**Working with object entries**](../content/knowledge/lessons/js-object-entries.yaml) (`js-object-entries`) - intermediate
  - Object.keys, values, entries and fromEntries for transforming objects.
- [**Formatting numbers and dates with Intl**](../content/knowledge/lessons/js-intl-formatting.yaml) (`js-intl-formatting`) - intermediate
  - Currency, numbers and dates formatted correctly for each locale, without hand-written code.
- [**Practical strings and regular expressions**](../content/knowledge/lessons/js-strings-and-regex.yaml) (`js-strings-and-regex`) - intermediate
  - The string methods you use daily, and regular expressions for patterns they cannot express.

#### Classes

Constructors that keep objects valid, private state, static factories, getters and saved data, and when a class is the wrong tool.

- [**Constructors that guarantee a valid object**](../content/knowledge/lessons/js-class-constructors.yaml) (`js-class-constructors`) - intermediate
  - Validate before assigning, throw instead of returning early, and keep slow work out of the constructor.
- [**Classes and private fields**](../content/knowledge/lessons/js-classes.yaml) (`js-classes`) - intermediate
  - Private state with #, brand checks that cannot be faked, and keeping this when methods are passed around.
- [**Static members and factory methods**](../content/knowledge/lessons/js-static-members.yaml) (`js-static-members`) - intermediate
  - Members that belong to the class rather than an instance, named constructors, and why changing static state is a hidden global.
- [**Getters and serialization boundaries**](../content/knowledge/lessons/js-getters-and-serialization.yaml) (`js-getters-and-serialization`) - intermediate
  - Getters that never change state, and toJSON and fromJSON as an explicit contract for saved data.
- [**Class or plain functions?**](../content/knowledge/lessons/js-class-or-functions.yaml) (`js-class-or-functions`) - intermediate
  - A class earns its place by protecting state; stateless logic is simpler as functions.

#### Built-in tools

JSON, errors, newer helpers and iteration.

- [**JSON: stringify and parse**](../content/knowledge/lessons/js-json.yaml) (`js-json`) - intermediate
  - Converting data to text and back, and the values that do not survive the trip.
- [**Error objects and causes**](../content/knowledge/lessons/js-error-objects.yaml) (`js-error-objects`) - intermediate
  - Throwing Error instances, custom error classes, and wrapping errors with a cause.
- [**Newer array and object helpers**](../content/knowledge/lessons/js-modern-helpers.yaml) (`js-modern-helpers`) - intermediate
  - at, findLast, Object.groupBy and Array.from: short replacements for common hand-written code.
- [**Iterables and generators**](../content/knowledge/lessons/js-iterators-and-generators.yaml) (`js-iterators-and-generators`) - intermediate
  - What makes for...of work, and generator functions that produce values on demand.

### 9. Advanced JS

**javascript.advanced** - Functions as values, closures in real code and deliberate error handling.

4 topics, 20 lessons

#### Functions as values

Passing, returning and looking up functions.

- [**Functions are values**](../content/knowledge/lessons/js-first-class-functions.yaml) (`js-first-class-functions`) - intermediate
  - Storing functions in variables and objects, and choosing behaviour by looking it up.
- [**What a callback receives and returns**](../content/knowledge/lessons/js-callback-arguments.yaml) (`js-callback-arguments`) - intermediate
  - The caller decides a callback's arguments and what happens to its return value.
- [**Higher-order functions**](../content/knowledge/lessons/js-higher-order-functions.yaml) (`js-higher-order-functions`) - intermediate
  - Functions that take or return functions, for reusable filters, sorts and wrappers.

#### Array methods

Each array method in depth: arguments, results and mutation.

- [**map: reshaping records**](../content/knowledge/lessons/js-map-in-depth.yaml) (`js-map-in-depth`) - intermediate
  - Turning API records into exactly the shape a page needs, without changing the originals.
- [**filter: selecting records**](../content/knowledge/lessons/js-filter-in-depth.yaml) (`js-filter-in-depth`) - intermediate
  - Combining conditions, search boxes and the falsy values that disappear by accident.
- [**reduce: totals and extremes**](../content/knowledge/lessons/js-reduce-totals.yaml) (`js-reduce-totals`) - intermediate
  - How reduce accumulates a result, why an initial value matters, and how to find a maximum.
- [**reduce: counting and grouping**](../content/knowledge/lessons/js-reduce-grouping.yaml) (`js-reduce-grouping`) - intermediate
  - Building an object of counts or groups, one element at a time.
- [**reduce: lookup objects**](../content/knowledge/lessons/js-reduce-building-objects.yaml) (`js-reduce-building-objects`) - intermediate
  - Indexing records by ID, the simpler Object.fromEntries, and when reduce is the wrong tool.
- [**find and findIndex: one match**](../content/knowledge/lessons/js-find-and-findindex.yaml) (`js-find-and-findindex`) - intermediate
  - Getting a single record, and handling the case where it is not there.
- [**some and every: yes-or-no questions**](../content/knowledge/lessons/js-some-and-every.yaml) (`js-some-and-every`) - intermediate
  - Checking whether any or all records pass a test, and what an empty list answers.
- [**sort and toSorted: ordering data**](../content/knowledge/lessons/js-sort-and-tosorted.yaml) (`js-sort-and-tosorted`) - intermediate
  - Comparators for numbers, text and fields, and the mutation that surprises everyone.
- [**flat and flatMap: nested lists**](../content/knowledge/lessons/js-flat-and-flatmap.yaml) (`js-flat-and-flatmap`) - intermediate
  - Collecting items from nested arrays, and mapping and filtering in one pass.

#### Combining functions

Chains, composition, factories and keeping data unchanged.

- [**Method chaining**](../content/knowledge/lessons/js-method-chaining.yaml) (`js-method-chaining`) - intermediate
  - Calling each method on the previous one's result, and keeping track of what that result is.
- [**Choosing the order of steps**](../content/knowledge/lessons/js-chaining-order.yaml) (`js-chaining-order`) - intermediate
  - Filter before you map, rank before you cut, and stop as soon as you have the answer.
- [**Function composition**](../content/knowledge/lessons/js-function-composition.yaml) (`js-function-composition`) - intermediate
  - Building one function out of small named steps, with pipe and compose.
- [**Closures and function factories**](../content/knowledge/lessons/js-closures-in-practice.yaml) (`js-closures-in-practice`) - intermediate
  - Functions that build configured functions, each with its own remembered settings and state.
- [**Pure functions**](../content/knowledge/lessons/js-pure-functions.yaml) (`js-pure-functions`) - intermediate
  - Same input, same output, nothing else changed: the functions that are easiest to trust.
- [**Side effects and mutation**](../content/knowledge/lessons/js-side-effects-and-mutation.yaml) (`js-side-effects-and-mutation`) - intermediate
  - The array methods that change their input, their copying alternatives, and updating nested records.
- [**Refactoring complex chains**](../content/knowledge/lessons/js-refactoring-chains.yaml) (`js-refactoring-chains`) - intermediate
  - When a chain stops being readable: naming steps, extracting decisions and removing repeated work.

#### Failure

When and how to throw.

- [**When to throw and when to recover**](../content/knowledge/lessons/js-throwing-errors.yaml) (`js-throwing-errors`) - intermediate
  - Throwing for broken assumptions, returning values for normal outcomes, and safe fallbacks.

### 10. TypeScript

**typescript.fundamentals** - Adding static types to JavaScript.

3 topics, 13 lessons

#### TypeScript essentials

From basic annotations to generics and typed API data.

- [**What TypeScript checks**](../content/knowledge/lessons/ts-what-types-do.yaml) (`ts-what-types-do`) - intermediate
  - Types are checked while you write code and erased before it runs.
- [**Typing functions**](../content/knowledge/lessons/ts-typing-functions.yaml) (`ts-typing-functions`) - intermediate
  - Parameter and return types, optional parameters, and the types of callbacks.
- [**Object types: type and interface**](../content/knowledge/lessons/ts-object-types.yaml) (`ts-object-types`) - intermediate
  - Describing the shape of objects, with optional and read-only properties.
- [**Unions and narrowing**](../content/knowledge/lessons/ts-unions-and-narrowing.yaml) (`ts-unions-and-narrowing`) - intermediate
  - Values that can be one of several types, and checks that let TypeScript know which.
- [**Null, undefined and optional values**](../content/knowledge/lessons/ts-null-and-optional.yaml) (`ts-null-and-optional`) - intermediate
  - How strict null checks catch missing values, and the shortcuts that defeat them.
- [**Generics**](../content/knowledge/lessons/ts-generics.yaml) (`ts-generics`) - intermediate
  - Writing one function or type that works for many types without losing information.
- [**Typing API data and async code**](../content/knowledge/lessons/ts-api-data.yaml) (`ts-api-data`) - intermediate
  - unknown versus any, validating responses, and typing async functions.

#### Modelling data

Arrays, literals, utility types and derived types.

- [**Arrays, tuples and readonly**](../content/knowledge/lessons/ts-arrays-and-tuples.yaml) (`ts-arrays-and-tuples`) - intermediate
  - Typing lists, fixed-length pairs, and collections that must not be changed.
- [**Literal types, as const and enums**](../content/knowledge/lessons/ts-literal-types.yaml) (`ts-literal-types`) - intermediate
  - Restricting values to an exact set, and choosing between unions and enums.
- [**Utility types: Partial, Pick, Omit and Record**](../content/knowledge/lessons/ts-utility-types.yaml) (`ts-utility-types`) - intermediate
  - Deriving new object types from existing ones instead of repeating them.
- [**Deriving types with typeof and keyof**](../content/knowledge/lessons/ts-deriving-types.yaml) (`ts-deriving-types`) - intermediate
  - Getting types from existing values and objects so there is one source of truth.

#### TypeScript in practice

Errors, configuration and library types.

- [**Typing errors in catch blocks**](../content/knowledge/lessons/ts-errors-in-catch.yaml) (`ts-errors-in-catch`) - intermediate
  - Why caught errors are unknown, and narrowing them safely.
- [**tsconfig, strictness and third-party types**](../content/knowledge/lessons/ts-config-and-declarations.yaml) (`ts-config-and-declarations`) - intermediate
  - The compiler options that matter, and where types for libraries come from.

### 11. DOM

**dom.manipulation** - Building interactive pages with the DOM.

3 topics, 13 lessons

#### Working with the page

Creating elements, setting text and responding to events.

- [**Creating and inserting elements**](../content/knowledge/lessons/dom-creating-elements.yaml) (`dom-creating-elements`) - beginner
  - Finding existing elements, building new ones, and adding them to the page.
- [**textContent versus innerHTML**](../content/knowledge/lessons/dom-text-and-html.yaml) (`dom-text-and-html`) - beginner
  - Why displaying user input with innerHTML opens a security hole, and the safe default.
- [**Responding to events**](../content/knowledge/lessons/dom-event-listeners.yaml) (`dom-event-listeners`) - beginner
  - Registering event callbacks, passing arguments and removing listeners.

#### Interactive pages

Delegation, forms, rendering from data and accessible interaction.

- [**Event bubbling and delegation**](../content/knowledge/lessons/dom-bubbling-and-delegation.yaml) (`dom-bubbling-and-delegation`) - intermediate
  - How events travel up the page, and handling many elements with one listener.
- [**Default actions and preventDefault**](../content/knowledge/lessons/dom-default-actions.yaml) (`dom-default-actions`) - intermediate
  - Stopping the browser's built-in behaviour, and how that differs from stopping propagation.
- [**Forms, FormData and validation**](../content/knowledge/lessons/dom-forms-and-formdata.yaml) (`dom-forms-and-formdata`) - intermediate
  - Reading form values reliably and validating them before they are sent.
- [**Rendering a list from data**](../content/knowledge/lessons/dom-rendering-lists.yaml) (`dom-rendering-lists`) - intermediate
  - Building the page from an array, and updating it without losing track of items.
- [**Keeping UI state in one place**](../content/knowledge/lessons/dom-ui-state.yaml) (`dom-ui-state`) - intermediate
  - Giving application state a clear owner and deriving the interface from it.
- [**Accessibility basics**](../content/knowledge/lessons/dom-accessibility-basics.yaml) (`dom-accessibility-basics`) - intermediate
  - Real buttons, labelled fields and announced updates: making interactive pages usable for everyone.

#### Browser features

Classes, keyboard input, storage and URL state.

- [**Classes, attributes and data attributes**](../content/knowledge/lessons/dom-classes-and-attributes.yaml) (`dom-classes-and-attributes`) - beginner
  - Changing appearance with classList, storing data with dataset, and hiding elements.
- [**Keyboard events and focus**](../content/knowledge/lessons/dom-keyboard-and-focus.yaml) (`dom-keyboard-and-focus`) - intermediate
  - Handling keys with event.key, shortcuts, and managing focus.
- [**Saving state in the browser**](../content/knowledge/lessons/dom-browser-storage.yaml) (`dom-browser-storage`) - intermediate
  - localStorage and sessionStorage, storing JSON, and what not to store there.
- [**Keeping state in the URL**](../content/knowledge/lessons/dom-url-state.yaml) (`dom-url-state`) - intermediate
  - Using query parameters for filters and search so links can be shared and the Back button works.

### 12. Testing

**engineering.testing** - Writing tests that catch real bugs and survive refactoring.

3 topics, 13 lessons

#### Unit tests

Assertions, seams, test doubles and test data.

- [**Assertions and what to mock**](../content/knowledge/lessons/testing-assertions-and-mocks.yaml) (`testing-assertions-and-mocks`) - beginner
  - Writing checks that fail clearly, and faking only the parts that make tests slow or unpredictable.
- [**Test seams: passing dependencies in**](../content/knowledge/lessons/testing-seams.yaml) (`testing-seams`) - intermediate
  - Making time, randomness and services replaceable so tests can control them.
- [**Stubs, spies and fakes**](../content/knowledge/lessons/testing-test-doubles.yaml) (`testing-test-doubles`) - intermediate
  - The different kinds of stand-in objects, and choosing the simplest one that works.
- [**Test data that stays readable**](../content/knowledge/lessons/testing-test-data.yaml) (`testing-test-data`) - intermediate
  - Factories with sensible defaults, so each test shows only what matters to it.

#### Test strategy

Structure, async tests, test levels, priorities and TDD.

- [**Structuring a test**](../content/knowledge/lessons/testing-structure.yaml) (`testing-structure`) - intermediate
  - Arrange, act, assert: tests that each check one behaviour and explain their failures.
- [**Testing async code**](../content/knowledge/lessons/testing-async-code.yaml) (`testing-async-code`) - intermediate
  - Awaiting results, asserting rejections and controlling time in tests.
- [**Unit, integration and end-to-end tests**](../content/knowledge/lessons/testing-integration.yaml) (`testing-integration`) - intermediate
  - What each level of test catches, and where to mock.
- [**Deciding what to test**](../content/knowledge/lessons/testing-what-to-test.yaml) (`testing-what-to-test`) - intermediate
  - Testing by risk, the edge cases that matter, and why coverage is not quality.
- [**Test-driven development**](../content/knowledge/lessons/testing-tdd.yaml) (`testing-tdd`) - intermediate
  - Writing a failing test first, then the code to pass it, then cleaning up.

#### Testing applications

Components, network mocks, end-to-end tests and snapshots.

- [**Testing UI components**](../content/knowledge/lessons/testing-ui-components.yaml) (`testing-ui-components`) - intermediate
  - Testing what the user sees and does, with queries by role and simulated interactions.
- [**Mocking network requests**](../content/knowledge/lessons/testing-mocking-network.yaml) (`testing-mocking-network`) - intermediate
  - Intercepting HTTP in tests instead of mocking your own fetch wrappers.
- [**Reliable end-to-end tests**](../content/knowledge/lessons/testing-e2e-practices.yaml) (`testing-e2e-practices`) - intermediate
  - Stable selectors, waiting for state instead of time, and independent test data.
- [**Snapshot tests**](../content/knowledge/lessons/testing-snapshots.yaml) (`testing-snapshots`) - intermediate
  - What snapshot tests catch, why large snapshots get approved without reading, and better alternatives.

### 13. Tooling

**engineering.tooling** - The everyday tools of professional development.

3 topics, 13 lessons

#### Git

Commits, branches, merging, conflicts, undoing and ignoring files.

- [**Commits and branches**](../content/knowledge/lessons/git-commits-and-branches.yaml) (`git-commits-and-branches`) - intermediate
  - What a commit records, what a branch really is, and commits worth reading later.
- [**Merging and rebasing**](../content/knowledge/lessons/git-merge-and-rebase.yaml) (`git-merge-and-rebase`) - intermediate
  - Two ways to combine branches, and the rule about rewriting shared history.
- [**Resolving merge conflicts**](../content/knowledge/lessons/git-resolving-conflicts.yaml) (`git-resolving-conflicts`) - intermediate
  - Reading conflict markers and combining both sides correctly.
- [**Undoing changes safely**](../content/knowledge/lessons/git-undoing-changes.yaml) (`git-undoing-changes`) - intermediate
  - Restore, amend, revert and reset, and which are safe once work is shared.
- [**.gitignore and keeping secrets out of Git**](../content/knowledge/lessons/git-ignore-and-secrets.yaml) (`git-ignore-and-secrets`) - intermediate
  - Which files never belong in a repository, and what to do when a secret is committed.

#### Packages and runtimes

Dependencies, scripts, Node versions and updates.

- [**npm, lockfiles and versions**](../content/knowledge/lessons/npm-dependencies.yaml) (`npm-dependencies`) - intermediate
  - Declaring dependencies, reading version ranges, and installing exactly what was tested.
- [**npm scripts and npx**](../content/knowledge/lessons/npm-scripts.yaml) (`npm-scripts`) - intermediate
  - Naming a project's common commands in package.json and running local tools.
- [**Managing Node.js versions**](../content/knowledge/lessons/node-versions.yaml) (`node-versions`) - intermediate
  - Keeping every machine and server on the same Node version.
- [**Updating dependencies and security audits**](../content/knowledge/lessons/npm-updates-and-audits.yaml) (`npm-updates-and-audits`) - intermediate
  - Keeping packages current, reading audit reports and upgrading major versions safely.

#### Build and quality

Linting, builds, CI and the terminal.

- [**Linters and formatters**](../content/knowledge/lessons/tool-linters-and-formatters.yaml) (`tool-linters-and-formatters`) - intermediate
  - Catching likely bugs automatically and ending arguments about style.
- [**Builds, bundlers and dev servers**](../content/knowledge/lessons/tool-builds-and-bundlers.yaml) (`tool-builds-and-bundlers`) - intermediate
  - What a build step does, and how development and production builds differ.
- [**Continuous integration**](../content/knowledge/lessons/tool-continuous-integration.yaml) (`tool-continuous-integration`) - intermediate
  - Running checks automatically on every push and pull request.
- [**Working in the terminal**](../content/knowledge/lessons/tool-terminal-basics.yaml) (`tool-terminal-basics`) - intermediate
  - Paths, exit codes, environment variables and pipes: the shell skills development tools assume.

### 14. Practices

**engineering.practices** - Habits that keep code correct, readable and easy to change.

3 topics, 13 lessons

#### Readable code

Names, functions, constants, comments and conditions.

- [**Naming things**](../content/knowledge/lessons/practices-naming.yaml) (`practices-naming`) - intermediate
  - Names that say what a value holds or what a function does, so code reads without comments.
- [**Functions that do one thing**](../content/knowledge/lessons/practices-small-functions.yaml) (`practices-small-functions`) - intermediate
  - Splitting long functions at natural boundaries so each part can be read, named and tested.
- [**Named constants instead of magic values**](../content/knowledge/lessons/practices-named-constants.yaml) (`practices-named-constants`) - intermediate
  - Giving unexplained numbers and strings a name and a single home.
- [**Comments that explain why**](../content/knowledge/lessons/practices-comments.yaml) (`practices-comments`) - intermediate
  - What belongs in a comment, and what the code itself should say.
- [**Readable conditions**](../content/knowledge/lessons/practices-readable-conditions.yaml) (`practices-readable-conditions`) - intermediate
  - Naming complex conditions, avoiding double negatives and keeping boolean logic clear.
- [**Duplication and the wrong abstraction**](../content/knowledge/lessons/practices-duplication.yaml) (`practices-duplication`) - intermediate
  - When to merge repeated code, and when two similar pieces should stay separate.

#### Robust code

Validating input, reporting failure, money and dates.

- [**Validating input at the boundary**](../content/knowledge/lessons/practices-validating-input.yaml) (`practices-validating-input`) - beginner
  - Guard clauses, checking values before using them, and reporting every problem at once.
- [**Reporting failure clearly**](../content/knowledge/lessons/practices-reporting-failure.yaml) (`practices-reporting-failure`) - intermediate
  - Result objects for expected failures, and translating low-level errors into useful ones.
- [**Money and floating-point numbers**](../content/knowledge/lessons/practices-money-and-floats.yaml) (`practices-money-and-floats`) - intermediate
  - Why 0.1 + 0.2 is not 0.3, and how to store and calculate money safely.
- [**Dates and time zones**](../content/knowledge/lessons/practices-dates-and-time-zones.yaml) (`practices-dates-and-time-zones`) - intermediate
  - Storing instants in UTC, displaying them in local time, and the Date pitfalls that cause off-by-one-day bugs.

#### Working in a team

Refactoring, code review and finding your way around.

- [**Refactoring safely**](../content/knowledge/lessons/practices-refactoring-safely.yaml) (`practices-refactoring-safely`) - intermediate
  - Changing structure without changing behaviour, in small steps protected by tests.
- [**Code review**](../content/knowledge/lessons/practices-code-review.yaml) (`practices-code-review`) - intermediate
  - Making pull requests easy to review, and reviewing others' code usefully.
- [**Reading unfamiliar code**](../content/knowledge/lessons/practices-reading-unfamiliar-code.yaml) (`practices-reading-unfamiliar-code`) - intermediate
  - Finding your way around a new codebase: entry points, following one request, and asking good questions.

### 15. Debugging

**engineering.debugging** - Finding and fixing bugs methodically.

4 topics, 13 lessons

#### Finding bugs

Errors, stack traces, the debugger and logging.

- [**Reading stack traces**](../content/knowledge/lessons/dbg-stack-traces.yaml) (`dbg-stack-traces`) - intermediate
  - What an error message and its stack trace tell you, and where to look first.
- [**The common TypeErrors**](../content/knowledge/lessons/dbg-common-type-errors.yaml) (`dbg-common-type-errors`) - intermediate
  - The handful of runtime errors behind most JavaScript crashes, and what each one usually means.
- [**The debugger and breakpoints**](../content/knowledge/lessons/dbg-debugger-and-breakpoints.yaml) (`dbg-debugger-and-breakpoints`) - intermediate
  - Pausing code to inspect real values instead of guessing.
- [**Narrowing down a bug**](../content/knowledge/lessons/dbg-narrowing-down.yaml) (`dbg-narrowing-down`) - intermediate
  - A repeatable method for finding the cause of a bug instead of guessing.
- [**Logging that helps**](../content/knowledge/lessons/dbg-logging.yaml) (`dbg-logging`) - intermediate
  - Writing log messages that answer questions later, without leaking data.

#### Common bug patterns

Async mistakes, shared references and wrong values.

- [**Debugging async code**](../content/knowledge/lessons/dbg-async-bugs.yaml) (`dbg-async-bugs`) - intermediate
  - Missing awaits, unhandled rejections and errors that surface far from their cause.
- [**Bugs from shared references**](../content/knowledge/lessons/dbg-shared-mutation.yaml) (`dbg-shared-mutation`) - intermediate
  - When changing one object unexpectedly changes another, and how to find who changed it.
- [**NaN, string concatenation and other wrong values**](../content/knowledge/lessons/dbg-wrong-values.yaml) (`dbg-wrong-values`) - intermediate
  - Tracing values that are the wrong type back to where they went wrong.

#### Browser tools

Requests and layout in DevTools.

- [**Debugging requests in the Network panel**](../content/knowledge/lessons/dbg-network-panel.yaml) (`dbg-network-panel`) - intermediate
  - Seeing exactly what the browser sent and received, and reading CORS errors.
- [**Debugging layout and CSS**](../content/knowledge/lessons/dbg-layout-and-css.yaml) (`dbg-layout-and-css`) - intermediate
  - Using the Elements panel to find why something is hidden, misplaced or the wrong size.

#### Debugging process

Bisecting, regression tests and asking for help.

- [**Finding the commit that broke it**](../content/knowledge/lessons/dbg-git-bisect.yaml) (`dbg-git-bisect`) - intermediate
  - Using git bisect to binary-search history for the change that introduced a bug.
- [**Fixing a bug with a failing test**](../content/knowledge/lessons/dbg-regression-tests.yaml) (`dbg-regression-tests`) - intermediate
  - Capturing a bug in a test before fixing it, so it cannot quietly return.
- [**Minimal reproductions and asking for help**](../content/knowledge/lessons/dbg-asking-for-help.yaml) (`dbg-asking-for-help`) - intermediate
  - Reducing a bug to the smallest example and writing a report someone can act on.

### 16. Architecture

**engineering.architecture** - Structuring applications and systems so they can grow and change safely.

8 topics, 25 lessons

#### Application structure

Separation of concerns, layers, coupling and cohesion.

- [**Boundaries and separation of concerns**](../content/knowledge/lessons/arch-boundaries.yaml) (`arch-boundaries`) - intermediate
  - Small public APIs, keeping calculations apart from presentation, and one job per function.
- [**Services, repositories and contracts**](../content/knowledge/lessons/arch-layers.yaml) (`arch-layers`) - intermediate
  - Who owns business rules, who owns storage, and checking data where it enters.
- [**Coupling and cohesion**](../content/knowledge/lessons/arch-coupling-and-cohesion.yaml) (`arch-coupling-and-cohesion`) - intermediate
  - The two measures behind most structural advice: what changes together, and what depends on what.

#### Design patterns

Composition, dependency injection and choosing patterns deliberately.

- [**Composing behaviour**](../content/knowledge/lessons/arch-composition.yaml) (`arch-composition`) - intermediate
  - Wrapping functions instead of subclassing, and registries instead of growing switch statements.
- [**Composition and inheritance**](../content/knowledge/lessons/arch-inheritance-depth.yaml) (`arch-inheritance-depth`) - intermediate
  - Choose between extending a class and giving an object a collaborator.
- [**Depending on interfaces**](../content/knowledge/lessons/arch-dependencies.yaml) (`arch-dependencies`) - intermediate
  - Passing collaborators in, hiding storage behind get and set, and adapting other people's data.
- [**Constructor dependency injection**](../content/knowledge/lessons/arch-constructor-injection.yaml) (`arch-constructor-injection`) - intermediate
  - Supply required collaborators when creating an instance.
- [**Choosing design patterns**](../content/knowledge/lessons/arch-choosing-patterns.yaml) (`arch-choosing-patterns`) - intermediate
  - Strategy, adapter, observer and factory as answers to specific problems, not goals.

#### State management

Shared state, state machines, and server versus client state.

- [**Events and shared state**](../content/knowledge/lessons/arch-events-and-state.yaml) (`arch-events-and-state`) - intermediate
  - Decoupling with an event bus, and a store that tells subscribers when state changes.
- [**Observable objects**](../content/knowledge/lessons/js-observable-objects.yaml) (`js-observable-objects`) - intermediate
  - Notify subscribers after state changes and provide a way to unsubscribe.
- [**State machines**](../content/knowledge/lessons/arch-state-machines.yaml) (`arch-state-machines`) - intermediate
  - Modelling processes with explicit states and allowed transitions instead of a pile of flags.
- [**Server state and client state**](../content/knowledge/lessons/arch-server-and-client-state.yaml) (`arch-server-and-client-state`) - intermediate
  - Data owned by the server versus state owned by the interface, and keeping a single source of truth.

#### API architecture

REST, GraphQL and real-time connections.

- [**Designing REST APIs**](../content/knowledge/lessons/arch-rest-design.yaml) (`arch-rest-design`) - intermediate
  - Resources, consistent responses, pagination and evolving an API without breaking clients.
- [**GraphQL and when to use it**](../content/knowledge/lessons/arch-graphql.yaml) (`arch-graphql`) - intermediate
  - Letting clients ask for exactly the data they need, and what that costs.
- [**Real-time updates: WebSockets and server-sent events**](../content/knowledge/lessons/arch-realtime.yaml) (`arch-realtime`) - intermediate
  - Pushing updates to clients, and choosing between WebSockets, SSE and polling.

#### System architecture

Monoliths, microservices, queues and events.

- [**Monoliths and microservices**](../content/knowledge/lessons/arch-monolith-and-microservices.yaml) (`arch-monolith-and-microservices`) - intermediate
  - One deployable application versus many small services, and when splitting pays off.
- [**Message queues and event-driven systems**](../content/knowledge/lessons/arch-queues-and-events.yaml) (`arch-queues-and-events`) - intermediate
  - Moving slow work out of the request, decoupling services with events, and handling duplicates.

#### Scalability and performance

Caching, scaling servers and scaling the database.

- [**Caching on the server**](../content/knowledge/lessons/arch-caching-strategies.yaml) (`arch-caching-strategies`) - intermediate
  - Cache-aside, expiry and invalidation: serving repeated reads without stale data.
- [**Scaling servers and load balancing**](../content/knowledge/lessons/arch-scaling-servers.yaml) (`arch-scaling-servers`) - intermediate
  - Vertical and horizontal scaling, stateless servers, and spreading traffic.
- [**Scaling the database**](../content/knowledge/lessons/arch-database-scaling.yaml) (`arch-database-scaling`) - intermediate
  - Read replicas, replication lag, and when partitioning becomes necessary.

#### Reliability and operations

Fault tolerance, observability and deployment.

- [**Fault tolerance**](../content/knowledge/lessons/arch-fault-tolerance.yaml) (`arch-fault-tolerance`) - intermediate
  - Timeouts, circuit breakers and graceful degradation: keeping one failure from spreading.
- [**Observability: logs, metrics and traces**](../content/knowledge/lessons/arch-observability.yaml) (`arch-observability`) - intermediate
  - Knowing what a running system is doing, and alerting on what users feel.
- [**Deployment strategies**](../content/knowledge/lessons/arch-deployment-strategies.yaml) (`arch-deployment-strategies`) - intermediate
  - Rolling, blue-green and canary releases, feature flags, and database changes that do not break old code.

#### Architectural decision-making

Trade-offs, technical debt and recording decisions.

- [**Trade-offs, technical debt and overengineering**](../content/knowledge/lessons/arch-tradeoffs-and-debt.yaml) (`arch-tradeoffs-and-debt`) - intermediate
  - Every architectural choice has a cost, and both shortcuts and excess design have to be paid for.
- [**Making and recording decisions**](../content/knowledge/lessons/arch-decision-records.yaml) (`arch-decision-records`) - intermediate
  - Matching effort to how reversible a decision is, and writing down why.

### 17. Data

**engineering.data** - Storing, querying and protecting application data.

3 topics, 13 lessons

#### Relational design

Normalisation, constraints and choosing a database.

- [**Normalization and joins**](../content/knowledge/lessons/data-normalization-and-joins.yaml) (`data-normalization-and-joins`) - beginner
  - One fact per row, and which rows each kind of join keeps.
- [**Constraints: letting the database enforce rules**](../content/knowledge/lessons/sql-constraints.yaml) (`sql-constraints`) - intermediate
  - Primary keys, foreign keys, unique and NOT NULL constraints as the last line of defence.
- [**Choosing a database**](../content/knowledge/lessons/data-choosing-a-database.yaml) (`data-choosing-a-database`) - intermediate
  - Relational, document and key-value stores, and why relational is the usual default.

#### Everyday SQL

Reading, writing, aggregating and combining data.

- [**SELECT, WHERE and ORDER BY**](../content/knowledge/lessons/sql-select-and-where.yaml) (`sql-select-and-where`) - intermediate
  - Asking a table for exactly the rows and columns you need.
- [**INSERT, UPDATE and DELETE**](../content/knowledge/lessons/sql-writing-data.yaml) (`sql-writing-data`) - intermediate
  - Changing data safely: always scoping updates, returning changed rows and upserting.
- [**Aggregates and GROUP BY**](../content/knowledge/lessons/sql-group-by.yaml) (`sql-group-by`) - intermediate
  - Counting, summing and averaging rows, per group and with conditions.
- [**Join pitfalls: double counting and lost rows**](../content/knowledge/lessons/sql-join-pitfalls.yaml) (`sql-join-pitfalls`) - intermediate
  - Why totals inflate after a join, and how a WHERE clause can undo a LEFT JOIN.
- [**Subqueries and common table expressions**](../content/knowledge/lessons/sql-subqueries-and-ctes.yaml) (`sql-subqueries-and-ctes`) - intermediate
  - Breaking a complex query into named steps with WITH.

#### SQL in production

Indexes, pagination, transactions, query counts and injection.

- [**Indexes**](../content/knowledge/lessons/sql-indexes.yaml) (`sql-indexes`) - intermediate
  - Why some queries scan the whole table, and how an index finds rows directly.
- [**Paginating queries**](../content/knowledge/lessons/sql-pagination.yaml) (`sql-pagination`) - intermediate
  - LIMIT and OFFSET, why deep pages get slow, and keyset pagination.
- [**Transactions**](../content/knowledge/lessons/sql-transactions.yaml) (`sql-transactions`) - intermediate
  - Grouping writes so they all succeed or all fail together.
- [**The N+1 query problem**](../content/knowledge/lessons/sql-n-plus-one.yaml) (`sql-n-plus-one`) - intermediate
  - How a loop of small queries slows a page down, and how to fetch in one go.
- [**SQL injection and parameterised queries**](../content/knowledge/lessons/sql-injection.yaml) (`sql-injection`) - intermediate
  - Why building SQL from strings is dangerous, and the simple fix.

### 18. Performance

**engineering.performance** - Making software fast where it matters, guided by measurement.

4 topics, 13 lessons

#### Measuring

Finding real bottlenecks and user-centred metrics.

- [**Measure before optimising**](../content/knowledge/lessons/perf-measure-first.yaml) (`perf-measure-first`) - intermediate
  - Finding the real bottleneck with profilers and timings instead of guessing.
- [**Core Web Vitals**](../content/knowledge/lessons/perf-web-vitals.yaml) (`perf-web-vitals`) - intermediate
  - Three user-centred measures of loading, responsiveness and visual stability.

#### Efficient code

Algorithms, lookups, the main thread and memory.

- [**Big-O and avoiding repeated work**](../content/knowledge/lessons/perf-big-o.yaml) (`perf-big-o`) - intermediate
  - Reading how work grows with input size, and replacing nested scans with a Set.
- [**Memoization**](../content/knowledge/lessons/perf-memoization.yaml) (`perf-memoization`) - intermediate
  - Caching results by argument, and the functions it is safe to cache.
- [**Fast lookups with Set and Map**](../content/knowledge/lessons/perf-lookups-with-sets-and-maps.yaml) (`perf-lookups-with-sets-and-maps`) - intermediate
  - Replacing repeated searches through arrays with constant-time lookups.
- [**Keeping the main thread free**](../content/knowledge/lessons/perf-main-thread.yaml) (`perf-main-thread`) - intermediate
  - Why long JavaScript tasks freeze the page, and how to split or move heavy work.
- [**Memory leaks in long-lived pages**](../content/knowledge/lessons/perf-memory-leaks.yaml) (`perf-memory-leaks`) - intermediate
  - Listeners, timers and caches that keep growing, and how to clean them up.

#### Loading

Bundle size, images and request waterfalls.

- [**JavaScript bundle size**](../content/knowledge/lessons/perf-bundle-size.yaml) (`perf-bundle-size`) - intermediate
  - Shipping less code: code splitting, lazy loading routes and avoiding heavy dependencies.
- [**Images that load fast**](../content/knowledge/lessons/perf-images.yaml) (`perf-images`) - intermediate
  - Right-sized images, modern formats, lazy loading and reserved space.
- [**Request waterfalls**](../content/knowledge/lessons/perf-request-waterfalls.yaml) (`perf-request-waterfalls`) - intermediate
  - When each download waits for the previous one, and how to start them sooner.

#### Rendering

DOM updates, long lists and animation.

- [**Batching DOM reads and writes**](../content/knowledge/lessons/perf-dom-batching.yaml) (`perf-dom-batching`) - intermediate
  - Avoiding forced layout by grouping measurements before changes.
- [**Rendering long lists**](../content/knowledge/lessons/perf-long-lists.yaml) (`perf-long-lists`) - intermediate
  - Pagination, infinite scroll and virtualisation for lists of thousands of rows.
- [**Smooth animations**](../content/knowledge/lessons/perf-smooth-animation.yaml) (`perf-smooth-animation`) - intermediate
  - Animating transform and opacity, and timing updates with requestAnimationFrame.

### 19. Algorithm patterns

**algorithms.patterns** - The recurring ideas behind coding-interview problems.

5 topics, 25 lessons

#### Arrays and strings

Lookups, pointers, windows and running totals.

- [**Hash-map lookups**](../content/knowledge/lessons/algo-hash-lookups.yaml) (`algo-hash-lookups`) - intermediate
  - Using Map and Set to avoid repeated searches through an array.
- [**Two pointers**](../content/knowledge/lessons/algo-two-pointers.yaml) (`algo-two-pointers`) - intermediate
  - Walking an array from both ends, or with separate read and write positions.
- [**Sliding windows**](../content/knowledge/lessons/algo-sliding-window.yaml) (`algo-sliding-window`) - intermediate
  - Updating a running answer as a range of consecutive elements moves along the array.
- [**Prefix sums**](../content/knowledge/lessons/algo-prefix-sums.yaml) (`algo-prefix-sums`) - intermediate
  - Precomputing running totals so any range sum is one subtraction.
- [**Binary search**](../content/knowledge/lessons/algo-binary-search.yaml) (`algo-binary-search`) - intermediate
  - Halving a sorted range at every step, and the variations interviews build on it.
- [**Monotonic stacks and deques**](../content/knowledge/lessons/algo-monotonic-stacks.yaml) (`algo-monotonic-stacks`) - advanced
  - Keeping values in sorted order on a stack to answer 'next greater' and window-maximum questions.

#### Graphs

Searching, ordering and connecting.

- [**Breadth-first search**](../content/knowledge/lessons/algo-bfs.yaml) (`algo-bfs`) - intermediate
  - Exploring level by level with a queue, from one starting point or many.
- [**Shortest paths**](../content/knowledge/lessons/algo-shortest-paths.yaml) (`algo-shortest-paths`) - advanced
  - BFS when every step costs the same, Dijkstra and Bellman-Ford when edges have weights.
- [**Depth-first search on graphs and grids**](../content/knowledge/lessons/algo-graph-dfs.yaml) (`algo-graph-dfs`) - advanced
  - Flood fills, searching from the edges inward, and copying graphs with a map.
- [**Topological sort**](../content/knowledge/lessons/algo-topological-sort.yaml) (`algo-topological-sort`) - advanced
  - Ordering tasks so every prerequisite comes first, and detecting when no order exists.
- [**Union-Find**](../content/knowledge/lessons/algo-union-find.yaml) (`algo-union-find`) - advanced
  - Tracking which items are connected, with near-constant-time merges and checks.
- [**Counting components and finding cycles**](../content/knowledge/lessons/algo-components-and-cycles.yaml) (`algo-components-and-cycles`) - advanced
  - Using Union-Find to count groups, detect redundant edges and recognise trees.
- [**Connectivity as a threshold rises**](../content/knowledge/lessons/algo-connectivity-over-time.yaml) (`algo-connectivity-over-time`) - advanced
  - Opening cells in order and asking when two points first connect.

#### Trees and heaps

Recursion on trees and priority queues.

- [**Recursion on binary trees**](../content/knowledge/lessons/algo-tree-recursion.yaml) (`algo-tree-recursion`) - advanced
  - Letting each subtree report one value upward, and the traversal orders that matter.
- [**Heaps and priority queues**](../content/knowledge/lessons/algo-heaps.yaml) (`algo-heaps`) - intermediate
  - A structure that always hands you the largest or smallest item next.
- [**Top k with a bounded heap**](../content/knowledge/lessons/algo-top-k.yaml) (`algo-top-k`) - advanced
  - Keeping only the best k candidates instead of sorting everything.
- [**The running median**](../content/knowledge/lessons/algo-running-median.yaml) (`algo-running-median`) - advanced
  - Two heaps meeting in the middle of a growing stream.

#### Choosing and optimising

Intervals, greedy choices, dynamic programming and backtracking.

- [**Intervals**](../content/knowledge/lessons/algo-intervals.yaml) (`algo-intervals`) - intermediate
  - Sorting ranges by start or end, and the endpoint rule that changes the answer.
- [**Greedy choices**](../content/knowledge/lessons/algo-greedy.yaml) (`algo-greedy`) - advanced
  - Making the locally best move, and the argument that proves it is safe.
- [**Dynamic programming: the idea**](../content/knowledge/lessons/algo-dp-basics.yaml) (`algo-dp-basics`) - intermediate
  - Solving each smaller problem once and building the answer from those results.
- [**Choosing what a DP entry means**](../content/knowledge/lessons/algo-dp-state.yaml) (`algo-dp-state`) - advanced
  - Defining dp[i] precisely: ending here, up to here, or exactly this amount.
- [**Two-dimensional DP tables**](../content/knowledge/lessons/algo-dp-tables.yaml) (`algo-dp-tables`) - advanced
  - Grids of subproblems for paths, common subsequences and edit distance.
- [**Backtracking**](../content/knowledge/lessons/algo-backtracking.yaml) (`algo-backtracking`) - advanced
  - Choose, explore, undo: building every valid answer one decision at a time.

#### Structures in practice

Linked-list techniques and designing your own structures.

- [**Linked list techniques**](../content/knowledge/lessons/algo-linked-list-techniques.yaml) (`algo-linked-list-techniques`) - advanced
  - Use dummy nodes, reverse links safely, and copy lists with random references.
- [**Designing data structures**](../content/knowledge/lessons/algo-designing-structures.yaml) (`algo-designing-structures`) - advanced
  - Build a trie for prefix lookup and an LRU cache for recently used entries.

## Quiz and review set bank

Quiz sets preserve stable question IDs and evidence. They support Knowledge practice and are also loaded by Learn checkpoints and Interview banks.

### Introduction to JavaScript

- [**Introduction Orientation**](../content/knowledge/javascript/introduction-orientation.yaml) (`introduction-orientation`) - 17 questions
  - Check the core mental models introduced by the beginner JavaScript module.

### Web & HTTP

- [**HTTP Status Comparison**](../content/knowledge/javascript/http-status-comparison.yaml) (`http-status-comparison`) - 4 questions
  - Compare status classes and method intents so API clients show the right loading, success, and error UI.
- [**Web & HTTP Practice**](../content/knowledge/javascript/web-and-http-practice.yaml) (`web-and-http-practice`) - 9 questions
  - Questions taught by the Web & HTTP topics: handling responses, choosing status codes, reading URLs, building query strings and ordering routes.
- [**Web & HTTP Review**](../content/knowledge/javascript/web-and-http-review.yaml) (`web-and-http-review`) - 3 questions
  - Check HTTP methods, status classes, queries, and routing basics.
- [**Web Foundations Review**](../content/knowledge/javascript/web-foundations-review.yaml) (`web-foundations-review`) - 16 questions
  - Caching, cookies and sessions, CORS, and defending against XSS and CSRF.

### Backend

- [**Backend in Production Review**](../content/knowledge/javascript/backend-production-review.yaml) (`backend-production-review`) - 21 questions
  - Database connections, migrations, uploads, streams, rate limits, webhooks and graceful shutdown.
- [**Node.js and Backend Review**](../content/knowledge/javascript/backend-review.yaml) (`backend-review`) - 18 questions
  - How Node serves requests, middleware, validation, configuration, authentication and server errors.

### Fundamentals

- [**Async & Promises Check**](../content/knowledge/javascript/async-promises-check.yaml) (`async-promises-check`) - 3 questions
  - Quick conceptual checks for callbacks, Promises, and await.
- [**Conditionals Concept Check**](../content/knowledge/javascript/conditionals-concept-check.yaml) (`conditionals-concept-check`) - 2 questions
  - Check if/else branching after the Decisions lessons.
- [**Conditionals Review**](../content/knowledge/javascript/conditionals-review.yaml) (`conditionals-review`) - 3 questions
  - Check branching, else paths, and truthiness after the Decisions lessons.
- [**Functions Concept Check**](../content/knowledge/javascript/functions-concept-check.yaml) (`functions-concept-check`) - 2 questions
  - Check returns and string assembly after the Functions lessons.
- [**Functions & Scope Check**](../content/knowledge/javascript/functions-scope-check.yaml) (`functions-scope-check`) - 3 questions
  - Confirm returns, parameters, and closure basics.
- [**JavaScript Fundamentals Review**](../content/knowledge/javascript/fundamentals-review.yaml) (`javascript-fundamentals-review`) - 2 questions
  - A short reusable Knowledge-mode practice set.
- [**Fundamentals Values Review**](../content/knowledge/javascript/fundamentals-values-review.yaml) (`fundamentals-values-review`) - 15 questions
  - Arithmetic, template literals, conversions, parameters, null and undefined.
- [**Values & Operators Concept Check**](../content/knowledge/javascript/values-operators-concept-check.yaml) (`values-operators-concept-check`) - 2 questions
  - Check strict equality and comparison behavior after Values & Operators.
- [**Variables Concept Check**](../content/knowledge/javascript/variables-concept-check.yaml) (`variables-concept-check`) - 2 questions
  - Check whether you understand variable names and numeric values.

### Control Flow

- [**Control Flow Review**](../content/knowledge/javascript/control-flow-review.yaml) (`control-flow-review`) - 30 questions
  - Loops, branching, early returns, errors and recursion.
- [**Loops Concept Check**](../content/knowledge/javascript/loops-concept-check.yaml) (`loops-concept-check`) - 2 questions
  - Check accumulation loops after the Loops lessons.
- [**Loops & Iteration Review**](../content/knowledge/javascript/loops-iteration-review.yaml) (`loops-iteration-review`) - 4 questions
  - Check for/while patterns, break, continue, and accumulators.

### Collections

- [**Array Methods Concept Check**](../content/knowledge/javascript/array-methods-concept-check.yaml) (`array-methods-concept-check`) - 3 questions
  - Check map/filter/reduce mental models after the array methods lessons.
- [**Arrays & Objects Review**](../content/knowledge/javascript/arrays-objects-review.yaml) (`arrays-objects-review`) - 3 questions
  - Indexing, length, and property access after the collections lessons.
- [**Collections Concept Check**](../content/knowledge/javascript/collections-concept-check.yaml) (`collections-concept-check`) - 2 questions
  - Check array indexing after the Collections lessons.
- [**Everyday Collections Review**](../content/knowledge/javascript/collections-everyday-review.yaml) (`collections-everyday-review`) - 9 questions
  - Adding and removing items, nested data and queues.
- [**Data Structures & Algorithms Review**](../content/knowledge/javascript/data-structures-algorithms-review.yaml) (`data-structures-algorithms-review`) - 4 questions
  - Check Maps, Sets, lists, trees, two pointers, frequency maps, and greedy reach.
- [**Matrix, Window & Design Review**](../content/knowledge/javascript/interview-matrix-window-design-review.yaml) (`interview-matrix-window-design-review`) - 6 questions
  - Reinforce min stack, rotated minimum, matrix walks, prefix subarray counts, list deletion, interval insert, and minimum window.
- [**Matrices Intro Review**](../content/knowledge/javascript/matrices-intro-review.yaml) (`matrices-intro-review`) - 4 questions
  - Reinforce row/column indexing and building an n×m result when transposing an m×n matrix.
- [**Trees & Graphs Review**](../content/knowledge/javascript/trees-graphs-review.yaml) (`trees-graphs-review`) - 4 questions
  - Check BST validation, path sums, grid islands, and cycle detection.

### Async

- [**Async Advanced Review**](../content/knowledge/javascript/async-advanced-review.yaml) (`async-advanced-review`) - 4 questions
  - Check then-chains, Promise.all, and await error fallbacks.
- [**Coordinating Async Work Review**](../content/knowledge/javascript/async-coordination-review.yaml) (`async-coordination-review`) - 25 questions
  - Sequential and concurrent awaits, async iteration, promise return values and the Promise combinators.
- [**Async Requests in Practice Review**](../content/knowledge/javascript/async-requests-review.yaml) (`async-requests-review`) - 36 questions
  - Fetching, cancellation, request state, retries, stale responses, debouncing, throttling, concurrency limits and polling.
- [**Runtime Foundations Review**](../content/knowledge/javascript/runtime-foundations-review.yaml) (`runtime-foundations-review`) - 5 questions
  - The event loop, references and copying, and what this refers to.

### Modern JS

- [**Class Design Review**](../content/knowledge/javascript/class-design-review.yaml) (`class-design-review`) - 5 questions
  - Composition, dependency injection, lifecycle, subscriptions and request cancellation.
- [**Class Lifecycle Concept Check**](../content/knowledge/javascript/class-lifecycle-concept-check.yaml) (`class-lifecycle-concept-check`) - 6 questions
  - Check lifecycle guards, resource cleanup and cancellation after guided and independent practice.
- [**Classes Concept Check**](../content/knowledge/javascript/classes-concept-check.yaml) (`classes-concept-check`) - 6 questions
  - Check constructor invariants, private state, factories and serialization after the Classes lessons.
- [**Classes Review**](../content/knowledge/javascript/classes-review.yaml) (`classes-review`) - 13 questions
  - Constructors, private state, static factories, getters, serialization, and choosing between classes and functions.
- [**Modern ES6 Scenarios**](../content/knowledge/javascript/modern-es6-scenarios.yaml) (`modern-es6-scenarios`) - 4 questions
  - Destructure, spread, and arrow-function choices in everyday JavaScript — why the modern form fits the job.
- [**Modern JavaScript Review**](../content/knowledge/javascript/modern-js-review.yaml) (`modern-js-review`) - 18 questions
  - Spread and rest, modules, object entries, Intl formatting, strings and regular expressions, and classes.
- [**Modern JS Tools Review**](../content/knowledge/javascript/modern-js-tools-review.yaml) (`modern-js-tools-review`) - 12 questions
  - JSON, error objects, newer helpers, iterables and generators.

### Advanced JS

- [**Array Methods Review**](../content/knowledge/javascript/advanced-array-methods-review.yaml) (`advanced-array-methods-review`) - 36 questions
  - map, filter, reduce, find, some, every, sort and flatMap on realistic data.
- [**Combining Functions Review**](../content/knowledge/javascript/advanced-combining-functions-review.yaml) (`advanced-combining-functions-review`) - 26 questions
  - Chaining, operation order, composition, factories, pure functions, mutation and refactoring.
- [**Functions as Values Review**](../content/knowledge/javascript/advanced-functions-review.yaml) (`advanced-functions-review`) - 12 questions
  - First-class functions, callbacks and higher-order functions in everyday code.
- [**Closures & Errors Review**](../content/knowledge/javascript/closures-errors-review.yaml) (`closures-errors-review`) - 4 questions
  - Check closure capture, private state, throw, and defensive fallbacks.

### TypeScript

- [**TypeScript Modelling Review**](../content/knowledge/javascript/typescript-modelling-review.yaml) (`typescript-modelling-review`) - 18 questions
  - Arrays and tuples, literal types, utility types, derived types, caught errors and configuration.
- [**TypeScript Review**](../content/knowledge/javascript/typescript-review.yaml) (`typescript-review`) - 21 questions
  - What types check, typing functions and objects, unions and narrowing, null safety, generics and API data.

### DOM

- [**DOM and Browser Review**](../content/knowledge/javascript/dom-browser-features-review.yaml) (`dom-browser-features-review`) - 12 questions
  - Classes and attributes, keyboard and focus, browser storage and URL state.
- [**DOM & Browser Review**](../content/knowledge/javascript/dom-browser-review.yaml) (`dom-browser-review`) - 4 questions
  - Check element creation, text updates, and click handlers.
- [**Interactive Pages Review**](../content/knowledge/javascript/dom-interactive-review.yaml) (`dom-interactive-review`) - 18 questions
  - Event delegation, default actions, forms, rendering lists, UI state and accessibility.

### Testing

- [**Testing Applications Review**](../content/knowledge/javascript/testing-applications-review.yaml) (`testing-applications-review`) - 21 questions
  - Test doubles, test data, TDD, UI and network testing, end-to-end practice and snapshots.
- [**Testing Fundamentals Review**](../content/knowledge/javascript/testing-fundamentals-review.yaml) (`testing-fundamentals-review`) - 3 questions
  - Check assertions, mocks, and injectable seams.
- [**Testing in Practice Review**](../content/knowledge/javascript/testing-practice-review.yaml) (`testing-practice-review`) - 12 questions
  - Structuring tests, async tests, test levels and deciding what to test.

### Tooling

- [**Git and Tooling Review**](../content/knowledge/javascript/git-tooling-review.yaml) (`git-tooling-review`) - 15 questions
  - Commits and branches, merging and rebasing, conflicts, undoing changes and npm dependencies.
- [**Tooling Workflow Review**](../content/knowledge/javascript/tooling-workflow-review.yaml) (`tooling-workflow-review`) - 24 questions
  - Git hygiene, npm scripts, Node versions, updates, linting, builds, CI and the terminal.

### Practices

- [**Engineering Practices Review**](../content/knowledge/javascript/engineering-practices-review.yaml) (`engineering-practices-review`) - 4 questions
  - Guard clauses, defensive checks, and error-handling choices that keep small programs trustworthy.
- [**Engineering Practices Review**](../content/knowledge/javascript/practices-review.yaml) (`practices-review`) - 33 questions
  - Readable code, money and dates, refactoring, code review and reading unfamiliar code.

### Debugging

- [**Debugging Patterns Review**](../content/knowledge/javascript/debugging-patterns-review.yaml) (`debugging-patterns-review`) - 24 questions
  - Common bug patterns, browser tools and a dependable debugging process.
- [**Errors and Debugging Review**](../content/knowledge/javascript/debugging-review.yaml) (`debugging-review`) - 15 questions
  - Reading errors and stack traces, the debugger, narrowing down bugs and useful logging.

### Architecture

- [**Application and API Architecture Review**](../content/knowledge/javascript/architecture-design-review.yaml) (`architecture-design-review`) - 21 questions
  - Coupling and cohesion, design patterns, state machines, client and server state, REST, GraphQL and real-time APIs.
- [**System Architecture Review**](../content/knowledge/javascript/architecture-systems-review.yaml) (`architecture-systems-review`) - 30 questions
  - Services and queues, caching and scaling, reliability and operations, and architectural decisions.
- [**Software Composition II Review**](../content/knowledge/javascript/software-composition-ii-review.yaml) (`software-composition-ii-review`) - 4 questions
  - Check composition wrappers, contracts, stores, pipelines, and services.
- [**Software Composition III Review**](../content/knowledge/javascript/software-composition-iii-review.yaml) (`software-composition-iii-review`) - 4 questions
  - Check dependency direction, manifests, decomposition, and safe handlers.
- [**Software Composition Review**](../content/knowledge/javascript/software-composition-review.yaml) (`software-composition-review`) - 4 questions
  - Check senior assembly vocabulary for boundaries, events, and adapters.

### Data

- [**Data and SQL Practice Review**](../content/knowledge/javascript/data-sql-practice-review.yaml) (`data-sql-practice-review`) - 18 questions
  - Constraints, choosing a database, writing data, join pitfalls, CTEs and pagination.
- [**Databases & Data Review**](../content/knowledge/javascript/databases-and-data-review.yaml) (`databases-and-data-review`) - 3 questions
  - Check normalization, key-value stores, selects, and joins.
- [**SQL and Databases Review**](../content/knowledge/javascript/sql-databases-review.yaml) (`sql-databases-review`) - 18 questions
  - Querying, aggregation, indexes, transactions, N+1 queries and SQL injection.

### Performance

- [**Performance & Complexity Review**](../content/knowledge/javascript/performance-and-complexity-review.yaml) (`performance-and-complexity-review`) - 3 questions
  - Check complexity labels, work reduction, and memoization.
- [**Performance Review**](../content/knowledge/javascript/performance-review.yaml) (`performance-review`) - 33 questions
  - Measuring, efficient code, loading and rendering performance.

### Algorithm patterns

- [**Advanced Graphs & Heaps Review**](../content/knowledge/javascript/advanced-graphs-review.yaml) (`advanced-graphs-review`) - 4 questions
  - Check when to reach for heaps, topological sort, and Union-Find.
- [**Algorithm Patterns Review**](../content/knowledge/javascript/algorithms-patterns-review.yaml) (`algorithms-patterns-review`) - 5 questions
  - Recognize common interview patterns and when to reach for them.
- [**Backtracking Intro Review**](../content/knowledge/javascript/backtracking-intro-review.yaml) (`backtracking-intro-review`) - 4 questions
  - Reinforce choose-explore-undo and why phone keypad combinations need every letter choice at each digit.
- [**BFS Intro Review**](../content/knowledge/javascript/bfs-intro-review.yaml) (`bfs-intro-review`) - 4 questions
  - Reinforce queue-based level expansion and why the first leaf reached is the minimum depth.
- [**DP & Backtracking Review**](../content/knowledge/javascript/dp-backtracking-review.yaml) (`dp-backtracking-review`) - 4 questions
  - Check dynamic programming recurrences and backtracking search rules.
- [**DP, Trees & Greedy Review**](../content/knowledge/javascript/dp-trees-greedy-review.yaml) (`dp-trees-greedy-review`) - 4 questions
  - Check coin change, word break, LCA, diameter, and jump game ideas.
- [**Heaps Intro Review**](../content/knowledge/javascript/heaps-intro-review.yaml) (`heaps-intro-review`) - 4 questions
  - Reinforce why priority queues repeatedly extract the current maximum and how Last Stone Weight uses that idea.
- [**K Closest Points Review**](../content/knowledge/javascript/heaps-k-closest-review.yaml) (`heaps-k-closest-review`) - 4 questions
  - Reinforce squared Euclidean distance and selecting the k nearest points with sort or a size-k max-heap.
- [**Median Stream Review**](../content/knowledge/javascript/heaps-median-stream-review.yaml) (`heaps-median-stream-review`) - 4 questions
  - Reinforce dual-heap balance for streaming medians and odd vs even count rules.
- [**Intervals Intro Review**](../content/knowledge/javascript/intervals-intro-review.yaml) (`intervals-intro-review`) - 4 questions
  - Reinforce sorting before an adjacent overlap scan and the touch-vs-overlap rule for meeting attendance.
- [**Circle DP, Intervals, Scheduler & BST Review**](../content/knowledge/javascript/interview-circle-interval-sched-review.yaml) (`interview-circle-interval-sched-review`) - 6 questions
  - Reinforce circular house robber, non-overlapping intervals, task cooldown math, 01-matrix BFS, palindrome lists, and kth BST.
- [**Decode, Trie, Flow & Rooms Review**](../content/knowledge/javascript/interview-decode-trie-flow-review.yaml) (`interview-decode-trie-flow-review`) - 6 questions
  - Reinforce decode ways, matrix zeroing, tries, tree serde, ocean-flow DFS, and meeting-room sweeps.
- [**Regions, Random Lists, Trees & LCS Review**](../content/knowledge/javascript/interview-graph-list-tree-dp-review.yaml) (`interview-graph-list-tree-dp-review`) - 6 questions
  - Reinforce surrounded regions, random-list cloning, subtree checks, max path sum, LCS, and matrix binary search.
- [**Product, Jumps, Gas, Window & BFS Review**](../content/knowledge/javascript/interview-greedy-window-bfs-review.yaml) (`interview-greedy-window-bfs-review`) - 6 questions
  - Reinforce max-product subarrays, jump counts, gas circuits, replacement windows, rotting oranges, and tree reconstruction.
- [**Interview Hard Patterns Review**](../content/knowledge/javascript/interview-hard-patterns-review.yaml) (`interview-hard-patterns-review`) - 6 questions
  - Check trapping rain water, interval merging, 1D DP, graph cloning, LRU design, and grid backtracking.
- [**Topo, BFS, Edit Distance & TimeMap Review**](../content/knowledge/javascript/interview-topo-bfs-dp-design-review.yaml) (`interview-topo-bfs-dp-design-review`) - 5 questions
  - Reinforce alien dictionary, word ladder, Levenshtein DP, course order, and time-based maps.
- [**Tree Validity, Flights & LIS Review**](../content/knowledge/javascript/interview-tree-path-lis-review.yaml) (`interview-tree-path-lis-review`) - 5 questions
  - Reinforce graph trees, hop-limited cheapest paths, longest increasing subsequences, two-sum maps, and parentheses stacks.
- [**LeetCode Core Patterns Review**](../content/knowledge/javascript/leetcode-core-patterns-review.yaml) (`leetcode-core-patterns-review`) - 8 questions
  - Reinforce Kadane, container two-pointers, palindrome cleanup, list merging, prefix products, and anagram grouping.
- [**Linear-Time Patterns Review**](../content/knowledge/javascript/linear-time-patterns-review.yaml) (`linear-time-patterns-review`) - 4 questions
  - Check sliding windows, binary search, two pointers, and prefix sums.
- [**Shortest Path Intro Review**](../content/knowledge/javascript/shortest-path-intro-review.yaml) (`shortest-path-intro-review`) - 4 questions
  - Reinforce why BFS finds minimum edge count on unweighted graphs and how that differs from connectivity-only checks.
- [**Stack, Sort & Window Max Review**](../content/knowledge/javascript/stack-sort-window-review.yaml) (`stack-sort-window-review`) - 3 questions
  - Check monotonic stacks, sorting strategies, and deque window maximums.
- [**Topological Sort Intro Review**](../content/knowledge/javascript/topological-sort-intro-review.yaml) (`topological-sort-intro-review`) - 4 questions
  - Reinforce indegrees, peeling ready nodes with Kahn's algorithm, and detecting cycles when fewer than n nodes are ordered.
- [**Union-Find Intro Review**](../content/knowledge/javascript/union-find-intro-review.yaml) (`union-find-intro-review`) - 4 questions
  - Reinforce parent arrays, find roots, and using same-component checks for path existence.
- [**Number of Provinces Review**](../content/knowledge/javascript/union-find-provinces-review.yaml) (`union-find-provinces-review`) - 4 questions
  - Reinforce unioning adjacency-matrix edges and counting component roots as provinces.
- [**Swim in Rising Water Review**](../content/knowledge/javascript/union-find-swim-review.yaml) (`union-find-swim-review`) - 4 questions
  - Reinforce threshold connectivity — opening cells by elevation and unioning until start meets end.

## Coverage audit

- Missing subject-referenced lessons: 0
- Lesson files absent from subjects: 0
- Duplicate lesson references: 0
- Current catalog source: [`content/knowledge/subjects.yaml`](../content/knowledge/subjects.yaml)
