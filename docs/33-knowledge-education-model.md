# Knowledge as an interactive textbook (MR3 proposal, for review)

> Editorial policy: [Knowledge editorial standard](36-knowledge-editorial-standard.md) supersedes the fixed size limits in this historical design.

> **Superseded in part (focused modules).** Knowledge pages are now short,
> focused modules, not long topic pages: 1–3 paragraphs, at most two visuals,
> a short example and the questions they prepare for. The catalog uses the
> shared plain rows. See docs/34 for the format and the plan; the page layout
> and long sample topic below are historical.


Status: **Web & HTTP pilot approved; refinements done; migration planned in
[docs/34](34-knowledge-curriculum-roadmap.md).**
Approved decisions: fold problem reviews into concept lessons; embedded checks
count toward completion; prerequisites are recommendations; Web & HTTP first.
Product review then set the direction this pilot implements:

- **A library, not a quiz engine.** Subject → topic → lesson → section →
  blocks. Subjects are curriculum categories, shared with Learn, Projects and
  Interview. Lessons carry objectives, difficulty, technologies, canonical
  skills, prerequisites, related content (Learn, Projects, Interview subjects,
  other lessons), computed reading time, a revision and a publication status.
- **Reading first, flexible structure.** A lesson is substantial reading;
  questions mostly follow it as reinforcement, and a `check` block embeds one
  only where it helps. No fixed distribution is enforced.
- **Visuals are content, used where they teach.** Data-driven figures
  (anatomy, annotated listing, bands, table, comparison, a sequence diagram
  the reader can step through, a chart) plus registered image assets with alt
  text and caption. Provenance and QA review notes stay in the registry;
  readers see only an attribution a licence requires. No visual quota and no
  approval gate.
- **Instant, answer-specific feedback.** Each question is checked when
  answered; `answer.feedback` explains each choice. No submission, score or
  full retake; any question can be tried again.
- **Reading is not understanding.** `ReadingProgress` (one row per learner and
  lesson: visits, last position, optional "marked read") lets readers resume
  and see what they have read. Understanding comes only from answers
  (`QuestionAttempt`, `LearningEvidence`, mastery); completion still means
  every question answered correctly at its current revision. Guests keep
  reading on the device until they sign in.
- **Catalog.** Each subject lists its lessons by library topic with summary,
  reading time, level and technologies, and the reader's place in each
  (blue) apart from whether every question is answered (green). "Pick up
  where you left off" opens the last unfinished lesson at its section. The
  subject rail and progress panel count answered questions only.
- API: `GET /knowledge-lessons/{id}`, `GET /knowledge-lessons/{id}/progress`,
  `PUT /knowledge-lessons/{id}/reading`, `GET /knowledge-reading`,
  `GET /knowledge-assets/{file}`. Pages: `/knowledge?topic=<subject>`,
  `/knowledge/lessons/:lessonId[#section]`.

The rest of this document is the original proposal.

## 1. Audit: what Knowledge is today

| Observation | Evidence |
|---|---|
| Knowledge has no instructional content. A set is a title, a one-line description, and 2–8 questions. | `QuizSetSchema`: no field for explanation, examples or references. |
| The unit is a quiz, not a subject. Learners only reach the explanations by answering. | `/knowledge/quiz/:id` is the only page; the catalog lists quiz sets. |
| Much of the catalog reviews individual algorithm problems, not concepts. | 12 sets each review one LeetCode problem from Learn (`heaps-intro-review` is Last Stone Weight, `union-find-swim-review` is Swim in Rising Water…), and 8 `interview-*-review` sets mix several problems. 25 of 55 sets are `algorithms.patterns`. |
| Seven sets are not Knowledge material at all; they are Learn checkpoints. | `purpose: concept-check` with an `evidenceSequenceId`; they gate Learn transfer evidence. |
| Coverage is uneven. | Async: 2 sets, DOM: 1, testing: 1, performance: 1, HTTP: 2 (with overlapping questions before MR2); 25 for algorithm problems. |
| Links to the rest of the product exist only implicitly, through shared skill ids. | No set links to a Learn challenge or a Project. |

What is worth keeping: question ids and evidence (progress, mastery, Interview
references), MR2's question quality, the shared `ChoiceQuestion`, `RichText`
and `CodeBlock` components, and the authoritative grading path.

## 2. Proposed model

**Knowledge is a textbook of topics. Each topic teaches one subject on one
page; questions reinforce it.**

```
Subject (e.g. Web & HTTP)
└── Topic (e.g. HTTP methods and status codes)   ← one page, readable with no assessment
    ├── Overview            what it is and why it matters (2–4 short paragraphs)
    ├── Key terms           term → one-sentence definition
    ├── Principles          the few rules that explain most cases
    ├── Examples            code + walkthrough; output verified by the gate
    ├── Common mistakes     misconception → why it's wrong → the fix
    ├── Check yourself      2–3 questions placed after the section they reinforce
    ├── Practice            the topic's question set (the current quiz page)
    └── Apply it            links to Learn challenges, Projects, Interview items
```

- **Studying needs no assessment.** The page is useful even if no question is
  answered. Questions are optional, immediate and explained.
- **Questions stay where they are.** A topic references existing question ids
  (`checks:` inline, `practice:` at the end). Question files, ids, revisions,
  evidence and the grading endpoint are unchanged, so MR2 progress carries over.
- **Completion keeps today's meaning.** A topic's practice set is complete when
  every question has a correct answer at its current revision (MR2 rule).
  Reading is not tracked on the server. Optional: remember "studied" locally.
- **Concept checks move back under Learn**, where their evidence sequences
  already live. They stop appearing in the Knowledge catalog.
- **Problem-specific reviews** (12 single-problem sets and 8 `interview-*` mixes) become the
  "Check yourself" for the matching Learn problem, or merge into pattern topics
  (Heaps, Union-Find, Intervals…). Decision needed (§6).
- **No AI, no tabs, no cards.** A single scrolling page with an in-page table
  of contents, reusing `RichText`, `CodeBlock`, `ChoiceQuestion`, the catalog
  and the existing progress endpoints.

### Proposed subjects and topics (≈ 22 topics from today's 55 sets)

| Subject | Topics (sources) |
|---|---|
| JavaScript language | Values, types and comparison · Control flow and loops · Functions, scope and closures · Arrays and objects · Array methods · Modern syntax (destructuring, spread, arrows) · Errors and defensive code |
| Async JavaScript | Callbacks and promises · async/await and error handling |
| Browser | The DOM and events |
| Web & HTTP | HTTP methods and status codes · URLs, queries and routing |
| Data | Modeling, normalization and joins · Key-value storage |
| Software design | Boundaries and composition · Dependencies, adapters and events |
| Testing & performance | Assertions, mocks and seams · Complexity and work reduction |
| Data structures & algorithms | Hash maps and sets · Two pointers and sliding windows · Stacks, queues and monotonic structures · Trees and BFS/DFS · Graphs: topological sort, Union-Find, shortest paths · Heaps · Dynamic programming · Backtracking · Intervals and greedy |

## 3. Representative topic: HTTP methods and status codes

Sources today: `http-status-comparison` and `web-and-http-review`. Proposed file
`content/knowledge/topics/http-methods-and-status.yaml` (abridged here; the
real file would carry the full text):

```yaml
id: http-methods-and-status
revision: 1
subject: web-and-http
title: HTTP methods and status codes
summary: >-
  How a request says what it wants (the method) and how the response says what
  happened (the status), so clients retry, cache and show errors correctly.
prerequisites: []
skills: [javascript.http_methods, javascript.http_status, javascript.rest_routing]

overview: >-
  Every HTTP request names a method and a path; every response carries a
  three-digit status. Together they are a contract: GET /users/42 promises not
  to change anything, and 404 tells the client the request was understood but
  the resource does not exist. Clients that read this contract correctly know
  when to retry, what to cache and which message to show.

terms:
  - {term: Safe method, definition: "A method that must not change server state (GET, HEAD)."}
  - {term: Idempotent method, definition: "Repeating it leaves the server in the same state as doing it once (GET, PUT, DELETE)."}
  - {term: Status class, definition: "The first digit: 2xx success, 3xx redirection, 4xx client error, 5xx server error."}

principles:
  - The first digit of a status decides what the client should do next.
  - 4xx means "change the request"; retrying unchanged will not help. 5xx may succeed later.
  - Only idempotent requests are safe to retry blindly; POST needs an idempotency key.

examples:
  - title: Reacting to the status class
    code: |-
      function nextStep(status) {
        if (status >= 500) return "retry later";
        if (status >= 400) return "fix the request";
        if (status >= 300) return "follow the redirect";
        return "use the response";
      }
      console.log(nextStep(503), "/", nextStep(404));
    output: retry later / fix the request          # verified by the gate
    walkthrough: >-
      Checking from the highest class down keeps each branch simple. A 503 is a
      temporary server problem, so retrying with backoff is reasonable; a 404
      will fail the same way every time.

pitfalls:
  - mistake: Treating every non-200 response as a network failure.
    why: fetch only rejects when no response arrives; a 404 or 500 still resolves.
    fix: Check response.ok (or the status) before reading the body as data.
  - mistake: Returning 401 for a signed-in user who lacks permission.
    why: 401 means "not authenticated", so the client prompts for login again.
    fix: Use 403 Forbidden when identity is known but access is denied.

checks:                     # shown inline, after the section they reinforce
  - {after: principles, question: http-status-class-001}
  - {after: pitfalls, question: http-status-002}

practice: [http-method-intent-002, http-method-001, http-dashboard-003, http-error-default-004, http-route-003]

related:
  learn: [js-http-method-084, js-http-status-085, js-http-route-087]
  projects: [js-project-crud-app, js-project-auth-app]
```

### Page layout (one scrolling page)

```
← Knowledge · Web & HTTP
HTTP methods and status codes                      [On this page ▾]
How a request says what it wants and how the response says what happened…
Before this: —                              ~8 min read · Practice: 5 questions

Overview ……………………………… prose (RichText)
Key terms ……………………………… definition list
Principles …………………………… short numbered list
   ┌ Check yourself ─────────────────────────────┐
   │ Match each status code to its class.  [ChoiceQuestion, instant feedback]
   └─────────────────────────────────────────────┘
Examples ………………………………… CodeBlock + "Output" + walkthrough
Common mistakes ………………… mistake / why / fix, three short lines each
   ┌ Check yourself ┐ …
Practice ………………………………… "Test yourself: 5 questions" → existing quiz flow, inline
Apply it ………………………………… Learn: HTTP methods · HTTP status · REST routing
                                 Projects: CRUD app · Auth app
```

Inline checks reuse `ChoiceQuestion` with `review` (from MR1) and the existing
`POST /knowledge/answers`, which already records evidence.

## 4. Implementation outline

1. `content-schema`: `KnowledgeTopicSchema` (above) and a `subjects.yaml`.
   Questions stay in quiz sets; topics reference them.
2. `learning-engine`: load topics; validate that referenced questions, Learn
   challenges, Projects and prerequisites exist, that every topic has at least
   one example and one pitfall, that `checks` point at real sections, and that
   question skills are within the topic's skills. Example `output` runs in the
   behavioral gate, like MR2's predict-output check.
3. API: `GET /knowledge/topics` (catalog, by subject, with practice completion)
   and `GET /knowledge/topics/{id}` (learner-safe: question ids only).
   OpenAPI first, then regenerate the SDK.
4. Web: `KnowledgeTopicPage` at `/knowledge/:topicId`; the catalog lists
   subjects → topics. The current quiz page is embedded as Practice, and
   `/knowledge/quiz/:id` redirects to the owning topic.
5. Content: migrate one subject at a time (Web & HTTP first, then JavaScript
   language, then algorithms), each a separate MR passing `content:gate`.

## 5. Migration and progress

- No question id changes; topics only reference questions. Quiz-set ids remain
  as the practice sets inside topics, so catalog completion carries over.
- Sets merged into one topic: the topic's practice completion is the union of
  their questions, using the MR2 revision rule.
- Concept checks keep their ids and evidence sequences; only their catalog
  placement moves to Learn.

## 6. Decisions needed before the migration

1. **Problem-specific reviews** (12 single-problem sets, 8 `interview-*` mixes): move under the matching Learn problems,
   or fold into pattern topics? *Recommendation:* fold into pattern topics, and
   link from the Learn problem's completion screen.
2. **Inline checks and progress:** should inline "Check yourself" answers count
   toward practice completion? *Recommendation:* yes; they are the same
   questions, graded the same way.
3. **Prerequisites:** advisory links only, or locked order? *Recommendation:*
   advisory.
4. **"Studied" state:** track reading locally, on the server, or not at all?
   *Recommendation:* local only for now; no server schema change.
5. **Scope of the first MR:** Web & HTTP (2 topics) as the pilot.
