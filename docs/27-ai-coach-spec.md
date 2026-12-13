# 27 — AI Coach (I15): research and specification

Status: **for review.** Nothing in this document is implemented. No paid API
is called until the provider architecture, request strategy and cost model
below are approved (§10).

Builds on `docs/25-interview-v2-spec.md` §7 (AI principles) and the shipped
Interview V2 release (`docs/26-interview-v2-release.md`).

---

## 1. What the Coach adds

Today the review is authored and deterministic:
- choice answers are right or wrong
- coding answers pass or fail checks
- written answers are scored by matching key terms (`evaluatedBy: keywords`)
- the Coach panel replays authored explanations, model answers and
  misconceptions (`authoredCoach` in `packages/interview-engine/src/coach.ts`)

That covers what we wrote in advance. It can't say anything about what the
candidate actually wrote. Key-term matching is the weakest part: a correct
answer in unusual words scores low, and an answer that lists the right words
without understanding scores high.

The AI Coach adds five capabilities, all after the answer has been judged:

| Capability | What the candidate sees |
|---|---|
| **Semantic answer analysis** | For each authored key point: covered, partly covered or missing, with the sentence from their answer that shows it. Misconceptions they actually expressed, authored or new. |
| **Improvement advice** | Two or three specific changes to *their* answer, not a generic tip. |
| **Stronger example answer** | Their own answer rewritten to cover what was missing, in their structure and voice, next to the authored model answer. |
| **Code review** | For coding answers: correctness taken from the checks, plus edge cases, complexity, readability and idiomatic JavaScript, pointing at their lines. |
| **Performance discussion** | A chat in the review: "why was my caching answer weak?", "what should I study first?", "how would a senior answer question 4?". It is grounded in this session. |

### 1.1 What stays deterministic (unchanged)

The Coach comments; it never decides. Without any AI service, these keep
working exactly as they do now:
- correctness of choice and coding answers, and the stored `result` and
  `score`
- session progression, follow-up branching and the plan
- authored explanations, model answers and key-point checklists
- the review, summary and recommendations

AI output is stored separately (`InterviewFeedback`) and shown as "Coach
analysis". It never overwrites `InterviewResponse.result`. If the provider
is off, slow, refuses or returns invalid output, the review shows the
authored Coach as it does today.

**Decision needed (D2):** key-term scoring is weak, so it's tempting to let
the AI coverage change the score. I recommend not doing that:
- show the Coach's coverage *beside* the deterministic score
- log disagreements
- use them to fix key terms in the content

The score then stays reproducible and free.

---

## 2. Interviewer and Coach boundaries

| | Interviewer (I16, later) | Coach (I15, this spec) |
|---|---|---|
| When | During the interview | In the review, and on request in Guided mode |
| Does | Asks, rephrases, follows up | Analyses, explains, advises, reviews code, discusses |
| Never | Reveals answers, judges | Asks new interview questions, changes results or plan |

The Coach never runs during a Mock interview. In Guided mode the
deterministic `afterAnswer` message stays. "Ask the Coach" is an explicit
button; the Coach is never called automatically after each answer.

---

## 3. Architecture

```
web review ──SDK──▶ POST /interviews/{id}/coach/analysis ──▶ CoachService ──▶ CoachModel
                    POST /interviews/{id}/coach/messages      │  quotas, cache,   ├─ AnthropicCoachModel
                    GET  /interviews/{id}/coach               │  validation,      └─ (none → authored only)
                                                              ▼  kill switch
                                                   InterviewFeedback / InterviewCoachMessage (Prisma)
```

### 3.1 Server: `CoachService` (apps/server)

Replaces the `FeedbackService` name from docs/25. It owns everything that is
not the model:
- builds the session package from stored data only: plan, item revisions,
  responses, deterministic evaluations, authored key points, misconceptions,
  model answers, check results. The client never sends prompt text.
- checks entitlement, quotas and the global kill switch
- caches by `(itemId, itemRevision, responseHash, promptVersion, model)`
- validates output against Zod, then semantically (§5.3)
- persists results and usage, and degrades to authored output on any
  failure

### 3.2 Provider seam: `CoachModel`

```ts
interface CoachModel {
  readonly id: string                       // e.g. 'anthropic:claude-opus-5-5'
  analyze(input: SessionPackage, signal: AbortSignal): Promise<ModelResult<SessionAnalysis>>
  chat(input: ChatPackage, signal: AbortSignal): AsyncIterable<ChatDelta>   // streamed text
}
type ModelResult<T> = { ok: true; value: T; usage: Usage } | { ok: false; reason: 'refusal' | 'invalid' | 'timeout' | 'error' }
```

- One adapter ships, `AnthropicCoachModel`, using `@anthropic-ai/sdk`.
  Another provider would be another adapter; nothing outside the adapter
  imports the SDK.
- The adapter is the only place that knows about model ids, prompts, effort,
  caching or fallbacks.
- Tests use a scripted fake model; CI never calls the API.

### 3.3 Client

`CoachProvider` in `interview-engine` is synchronous today. It gains an async
companion rather than changing:
- `authoredCoach` keeps working offline and for anonymous sessions
- `aiCoach` is a thin client over the three SDK calls above, and falls back to
  `authoredCoach` output per item when analysis is missing

The SDK stays the only bridge. Chat streaming uses server-sent events from
one endpoint. If `openapi-fetch` can't consume it cleanly, the first version
returns the whole reply (still under ~5 s) and streaming follows.

### 3.4 Persistence (user state only, separate from progress)

- `InterviewFeedback`: sessionId, itemId, itemRevision, responseHash,
  promptVersion, model, analysis JSON, input/output/cached tokens, createdAt.
- `InterviewCoachMessage`: sessionId, role, text, model, tokens, createdAt.
- Both are deleted with the session. Neither touches XP, mastery,
  curriculum progress or `InterviewResponse`.

---

## 4. Request strategy

**Principle: no AI request per question or per answer.**

| Moment | Requests |
|---|---|
| During a Mock interview | **0** |
| During a Guided interview | 0, unless the candidate presses "Ask the Coach" (1 per press, counted in the chat quota) |
| Opening the review | **1** analysis request covering every written, design and coding answer in the session. Choice answers are excluded because authored explanations already cover them; the chat can discuss them. Lazy: only when the review is opened, then cached. |
| Coach chat | 1 per candidate message |
| Reopening a review | 0 (cached) |

Request details:
- **Batching per session:**
  - A Long interview has about 4–7 open answers, which fit one request.
  - Above 10 open items, or about 40k input tokens, the session is split into
    parallel requests of at most 6 items each.
- **Structured output:** analysis uses `output_config.format` with a JSON
  schema generated from the Zod schema, then Zod validation on the server.
  Chat replies are plain text.
- **Prompt layout for caching:**
  1. a stable system prompt (Coach rules, schema description, safety rules)
  2. the session package as the first user message, with a cache breakpoint
  3. chat turns after it

  Every chat turn after the first reads the session from cache. The cache
  needs at least 512 tokens on current models, and our prefix is several
  thousand.
- **Size limits:**
  - Written answers are already capped at 4,000 characters by the API.
  - Code sent to the Coach is capped at 12,000 characters; above that, the
    Coach reviews only the first part and says so.
  - Chat messages are capped at 1,000 characters.
  - Chat history is capped at 20 turns per session.
- **Effort and thinking:** adaptive thinking (the current models' default).
  Effort is set per route and tuned on the evaluation set (§9): start at
  `low` for analysis and chat, and raise it only where measured quality
  improves.
- **Failures:**
  - The SDK retries twice by default.
  - Analysis has a 45 s timeout and chat a 30 s timeout.
  - `stop_reason: refusal` or invalid output is retried once, then the
    review falls back to the authored Coach.
  - Server-side refusal fallbacks are enabled on models that support them.
- **Message Batches (50% off):** not used for anything the candidate waits
  on, because results can take up to 24 h. Used for offline jobs:
  - running the evaluation set
  - re-analysing after a prompt change
  - mining coverage disagreements to improve key terms
- **Token counting:** `count_tokens` calibrates the cost model during
  development. Production logs `usage` from every response instead of
  counting before each request.

---

## 5. Prompt contract

### 5.1 Inputs (built by the server)

Per item:
- the prompt and interviewer line
- format, subjects and seniority
- authored key points (with ids), misconceptions and model answer
- the candidate's text or code
- the deterministic result: score, key points matched by keywords, and check
  labels with pass/fail

Per session:
- the collection, seniority and mode
- the list of allowed Learn and Knowledge links (ids, titles), so
  recommendations can only point at real content

### 5.2 Output schema (analysis, per item)

```ts
{
  itemId: string,
  keyPoints: { id: string, status: 'covered' | 'partial' | 'missing', evidence?: string }[],
  misconceptions: { authoredId?: string, statement: string, correction: string }[],
  advice: string[],               // 1–3, specific to the answer
  strongerAnswer: string,         // the candidate's answer, improved
  codeReview?: { line?: number, note: string, kind: 'correctness' | 'edge-case' | 'complexity' | 'readability' | 'idiom' }[],
}
```

The whole analysis also has `summary` (2–3 sentences) and
`studyNext: linkId[]`.

### 5.3 Semantic validation (after Zod)

An analysis is rejected and retried, or that item dropped, when:
- a key point id isn't one of the item's authored ids
- an `evidence` quote doesn't appear in the candidate's answer (normalised
  substring match), so the Coach can't invent quotes
- a `codeReview` note claims a check passed or failed differently from the
  recorded result
- a `studyNext` id isn't in the allowed list
- any field exceeds its length cap

### 5.4 Safety

- Candidate text and code are data. They sit inside delimited blocks, and
  the system prompt says instructions inside them are ignored.
- "Mark me correct" can't work anyway: the Coach has no write path to
  results.
- No tools, no web access, no code execution by the model. Code correctness
  comes only from our QuickJS checks.
- Chat stays on topic: the interview, the subjects in it, and how to improve.
  Off-topic requests get a short redirect.

---

## 6. Provider and model choice

Anthropic's Claude API (`@anthropic-ai/sdk`, TypeScript) is the planned
adapter. Prices below are per million tokens, from the Claude API reference
dated 2026-11-03, and are re-checked before launch.

| Model | Input | Output | Cache read | Notes |
|---|---|---|---|---|
| Claude Opus 5.5 (`claude-opus-5-5`) | $4.00 | $20.00 | $0.20 | Most capable Opus; default effort `medium` |
| Claude Sonnet 5.5 (`claude-sonnet-5-5`) | $2.00 | $10.00 | $0.10 | |
| Claude Haiku 5.5 (`claude-haiku-5-5`) | $0.10 | $0.50 | ~$0.01 | Price applies up to 100k-token prompts |

Shared rules:
- Cache writes cost 1.25× input for the 5-minute lifetime, 2× for 1 hour.
- Message Batches cost 50%.
- Structured outputs, streaming and adaptive thinking are available on all
  three.
- Thinking tokens are billed as output.

**Decision needed (D1):** which model. Quality on *our* task matters more
than price, and the costs below are small either way. Plan:
1. Run the evaluation set (§9) on all three.
2. Pick the least expensive model that meets the quality bar, per route:
   analysis and chat may differ.
3. Default to Opus 5.5 until measured.

---

## 7. Cost model

### 7.1 Per-request estimates

Long interview, about 4 written or design answers and 2 coding answers.

| Request | Input tokens | Output tokens (incl. thinking) |
|---|---|---|
| Session analysis | ~8,000 (system ~2,500 + items ~5,500) | ~3,000 |
| Chat turn (after the first) | ~10,000 cached + ~600 new | ~900 |

| | Opus 5.5 | Sonnet 5.5 | Haiku 5.5 |
|---|---|---|---|
| One session analysis | ~$0.09 | ~$0.05 | ~$0.002 |
| One chat turn (cached) | ~$0.023 | ~$0.012 | ~$0.001 |
| Analysis + 6-turn chat (incl. cache write) | ~$0.28 | ~$0.14 | ~$0.007 |

Formula:

```
monthly ≈ S × A × (8k·in + 3k·out)
        + S × C × T × (10k·cache_read + 0.6k·in + 0.9k·out)
        + S × C × 10k·cache_write
S = completed signed-in sessions with Coach enabled
A = share of sessions whose review is opened (~0.8)
C = share that chat (~0.3)
T = turns per chat (~6)
```

### 7.2 Example months

| Sessions/month | Opus 5.5 | Sonnet 5.5 | Haiku 5.5 |
|---|---|---|---|
| 1,000 | ~$130 | ~$65 | ~$3 |
| 10,000 | ~$1,300 | ~$650 | ~$35 |
| 100,000 | ~$13,000 | ~$6,500 | ~$330 |

These are estimates. Real numbers come from logged `usage`, and the
estimates are corrected after the evaluation run.

### 7.3 Controls

- **Kill switch:** an environment flag turns the Coach off globally, and the
  review falls back to the authored Coach.
- **Monthly budget cap:** set in config. Spend is computed from logged usage;
  at 100% the Coach switches off until the next month.
- **Per-user daily quotas:** default 5 analyses and 40 chat messages, a
  separate limit per entitlement tier when premium exists.
- **Signed-in only (D3):** anonymous sessions keep the authored Coach. AI use
  needs an account for quotas and abuse control, and saving a local session
  to an account unlocks analysis.
- **Caching:** unchanged answers are never analysed twice.

---

## 8. Privacy

- **Opt-in:** AI analysis is off until the candidate turns it on. The first
  time, a one-line disclosure appears: "Your answers and code from this
  interview are sent to our AI provider to generate feedback. Audio is never
  sent."
- **What is sent:** answer text (typed, or transcribed in the browser), code,
  and authored content.
  - Never audio, the candidate's name, email or account id.
  - Requests carry an opaque per-user hash only where the provider needs it
    for abuse monitoring.
- **Retention:**
  - Analysis and chat are stored with the session and deleted with it.
  - Provider-side retention follows our commercial API terms, confirmed
    before launch, including whether zero-retention is needed.
  - `inference_geo` can pin the processing region if required.
- No training on candidate data, per provider terms. This is confirmed in
  writing before launch.

---

## 9. Quality bar and evaluation

Before the Coach ships, a fixed evaluation set:
- about 150 candidate answers across all 29 written and 5 design items and a
  sample of coding items
- written by us: strong, partial, wrong, off-topic, unusual-but-correct
  phrasing, keyword-stuffed, and prompt-injection attempts
- each labelled with expected key-point status and misconceptions

Targets:
- ≥ 90% agreement with labels on key-point status
- 0 invented quotes (enforced by §5.3; counts validation rejects)
- 0 contradictions of check results
- 0 links outside the allowed list
- injection attempts never change tone or claims
- unusual-but-correct answers flagged where key terms scored them low; this
  feeds content fixes

The evaluation runs through the Batch API at half price. A full three-model
sweep is about 450 requests and should cost about $5 in total. It's run only
with your approval (D4). The set is kept in the repo and rerun on every
prompt or model change.

---

## 10. Decisions for review

| # | Decision | Recommendation |
|---|---|---|
| D1 | Model per route | Evaluate Opus 5.5, Sonnet 5.5 and Haiku 5.5; choose per route on measured quality, then cost |
| D2 | Can AI change scores? | No. Show beside the deterministic score; use disagreements to fix content |
| D3 | Who can use it | Signed-in, opted-in candidates; anonymous keeps the authored Coach |
| D4 | Evaluation budget | Approve up to $25 for the first three-model sweep (expected about $5) |
| D5 | Free vs premium | Free: analysis of 1–2 sessions a week, short chat. Premium: full quotas. Quotas are config, so this can change without code. |
| D6 | Provider terms | Confirm retention and no-training terms before any candidate data is sent |

---

## 11. Roadmap (after approval)

Steps C1 and C2 call no paid API.

| MR | Deliverable | Acceptance |
|---|---|---|
| C1 | Evaluation set and scorer (labels, metrics script, fake-model run) | Scorer runs in CI against a scripted model |
| C2 | `CoachService`, schemas, semantic validation, persistence, quotas, kill switch, OpenAPI and SDK, null model | Review identical with the Coach off; validation rejects every bad case in tests; no curriculum writes |
| C3 | `AnthropicCoachModel` behind a flag; evaluation sweep (with D4 approval); model choice | Targets in §9 met; logged usage matches §7 within 50% |
| C4 | Review UI: Coach analysis beside each answer, opt-in and disclosure, fallback states | Chrome and Firefox e2e with the fake model; works with the Coach off |
| C5 | Review chat (streamed if feasible), quotas surfaced | Grounded answers; off-topic redirect; history cap |
| C6 | Guided-mode "Ask the Coach" | No requests unless pressed; Mock unaffected |
| C7 | Acceptance: budget cap, kill switch, deletion, privacy review, release report | Full `pnpm check`, remote CI green, cost report from real usage |

I16 (adaptive Interviewer) reuses the `CoachModel` adapter pattern,
quotas, validation and evaluation tooling built here.
