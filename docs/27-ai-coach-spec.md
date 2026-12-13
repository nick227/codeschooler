# 27 — AI integration: revised specification (A01)

Status: **A01–A10 implemented** (release report: [`29-ai-release-report.md`](29-ai-release-report.md)). Paid AI stays
disabled. No paid request, benchmark or real-candidate transmission happens
without explicit authorization. Activation steps:
[`28-ai-activation-checklist.md`](28-ai-activation-checklist.md).

This replaces the first I15 draft of this document (commit `9e71155`). The
decisions below come from the product review of that draft.

---

## 1. Principles

CodeSchooler is an education and interview-preparation platform, not a
general chatbot.

1. **Deterministic first.** Authored content and deterministic evaluation
   handle everything they reasonably can. Paid AI is reserved for analysis
   that is genuinely about one candidate's own words or résumé.
2. **Zero by default.** A standard interview, its review, résumé upload,
   consultation discussion, résumé-informed interviews and reopening results
   cost **zero** paid requests.
3. **Explicit and bounded.** Every paid request is started by the candidate,
   after consent, and is one request with fixed input and output limits.
   Oversized input is refused with a message, never split into extra calls.
4. **AI never decides.** AI never changes objective results (choice, factual,
   coding checks) and never produces hiring verdicts or employability scores.
5. **Never pay for the same advice twice.** General advice is authored once
   per question. AI returns structured findings that point at authored
   criterion ids; the app combines them with the authored material.

### Paid request budget per workflow

| Workflow | Paid requests |
|---|---:|
| Standard interview | 0 |
| Standard review | 0 |
| Résumé upload | 0 |
| Initial résumé analysis (consultation agenda) | 1, on request |
| Consultation presentation and discussion | 0 |
| Optional consultation summary | 1, on request |
| Résumé-informed interview | 0 |
| Personalized post-interview assessment | 1, on request |
| Reopening any existing result | 0 |

These are ceilings, not authorization to spend.

---

## 2. Decisions

| # | Decision |
|---|---|
| D1 | **OpenAI** is the primary provider. A small provider interface and a scripted mock provider stay; other commercial providers are deferred. |
| D2 | AI never overrides objective results. Keyword scores on open discussion are withdrawn (§3). |
| D3 | AI features need a signed-in account and explicit consent. Anonymous users keep the deterministic experience. |
| D4 | The benchmark is prepared, not run. No paid benchmark spend is authorized yet. |
| D5 | Usage limits and feature access are configuration. No subscription tiers; defaults are deliberately small. |
| D6 | Provider retention and training terms are verified (§9) and re-confirmed before real candidate data is sent. |
| — | Analysis is never automatic on opening a review: the candidate asks for it. |

---

## 3. Deterministic free-text evaluation

### 3.1 Audit of the 29 written questions

Every existing `short-response` item was reviewed:
- They all ask the candidate to explain, compare, design or reason ("how would
  you…", "when would you…", "what's the difference…, and when…").
- None has one bounded answer that string matching could judge fairly.

So **none is converted**. They become **discussion questions**:
- no numeric grade
- authored coaching (§4)
- optional personalized feedback (§7)

Bounded facts that interviews do need are covered by **new** `factual` items,
not by rewriting the discussion questions, so every saved interview still
points at the same, unchanged item.

### 3.2 `factual` format

For questions with one clear, short answer, for example: *"Which HTTP status
code means a resource was created?"* → `201`.

```yaml
- id: iq-http-fact-created
  format: factual
  interviewer: "Which HTTP status code means a request created a new resource?"
  answer:
    accepted: ["201", "201 Created"]
    incorrect:                           # known wrong answers, optional
      - {value: "200", feedback: "200 means OK; it doesn't say anything was created."}
    match: {numeric: true}               # every option below is opt-in or has a safe default
  explanation: "201 Created ..."
```

Matching is conservative and authored. The normalizer applies only these
steps:

| Step | Default | Notes |
|---|---|---|
| Trim and collapse whitespace | on | Always safe |
| Case | `insensitive` | `sensitive` for identifiers, keywords and code (`const`, `null`, `NaN`) |
| Surrounding quotes and backticks | stripped | `"const"`, `` `const` `` → `const` |
| Terminal full stop | stripped | Only a final `.` after a word; never inside code (`a.b`) |
| Leading article (a, an, the) | off | `articles: true` per item |
| Sentence wrappers | none | Only phrases listed in `wrappers:` (e.g. "it is", "the answer is") are stripped |
| Numeric equivalence | off | `numeric: true`: `201`, `201.0` and `2.01e2` compare as numbers |
| Programming punctuation | preserved | `===`, `?.`, `[]`, `=>` are never stripped or folded |

There is no fuzzy matching, edit distance or natural-language parsing.

**Three outcomes:**
- **correct**: matches an accepted answer
- **incorrect**: matches a listed known-wrong answer
- **unrecognized**: anything else

An unrecognized answer:
- is not marked wrong
- is excluded from scores
- shows the expected answer and explanation, with "We couldn't match this
  automatically"
- never triggers an AI request

### 3.3 Discussion questions

- `short-response` items and the written wrap-up of `design` items are
  **ungraded**. New responses record `result: answered`, with no score.
  Design items score only their objective multiple-choice stages.
- Summaries count discussion answers as "discussed". Subject scores use only
  objective results.
- **History:** saved responses keep their stored `partial`/`correct` values.
  The review labels them "scored by key terms (earlier interviews)".

---

## 4. Authored coaching for discussion questions

Every discussion question carries reusable coaching:

```yaml
keyPoints:                     # = evaluation criteria; ids are stable
  - {id: clarify, point: "Clarify the problem, inputs and edge cases", terms: [...]}
coaching:
  purpose: "Interviewers want to see a repeatable problem-solving process, not a memorised answer."
  recommendations: ["Narrate as you go ...", "..."]
  concepts: ["Brute force first", "Complexity analysis"]
  mistakes: ["Jumping straight to code ...", "..."]
  followUpQuestions: ["What would you do if the input didn't fit in memory?"]
  examples: [{label: "Concise answer", answer: "..."}]   # optional; modelAnswer is the main example
modelAnswer: "..."
```

- The review shows all of this to every candidate, free.
- AI feedback (§7) refers to criteria by `id` and adds only what is specific
  to the candidate's answer.

### 4.1 Behavioral and professional questions

A new **Behavioral and Professional** collection (subject `behavioral`)
contains common introductory and experience questions:
- "Tell me about yourself."
- "Why are you interested in this role?"
- "Tell me about a project you're proud of."
- "Describe a time you disagreed with a teammate."
- "Tell me about a mistake you made and what you learned."
- "How do you keep your skills current?"

They are discussion questions with full coaching. For example, "Tell me about
yourself" carries authored advice on:
- relevance to the role
- a present–past–future structure
- one or two concrete accomplishments
- keeping it to about two minutes

They are language- and technology-independent, so résumé-informed interviews
can also use them.

---

## 5. Shared AI gateway (server)

`apps/server/src/ai/` is one gateway used by every AI feature:
- interview assessment
- résumé analysis
- consultation summary

```
feature service ──▶ AiGateway.run(feature, user, evidence) ──▶ AiProvider
                     │ 1 kill switches (global, feature)        ├─ OpenAiProvider (Responses API)
                     │ 2 consent                                └─ MockProvider (scripted)
                     │ 3 cached result? → return (0 requests)
                     │ 4 claim (dedupe, one in-flight per user)
                     │ 5 daily quota
                     │ 6 input limit (refuse oversized)
                     │ 7 atomic budget reservation
                     │ 8 dispatch: timeout, no SDK retries
                     │ 9 settle actual cost, validate, store
                     ▼
        AiRequest (ledger) · AiResult (cache) · AiBudget (monthly) · AiConsent
```

| Concern | Rule |
|---|---|
| Configuration | `AI_ENABLED` (global switch, default off) and `AI_PROVIDER` = `mock` / `openai`. Each feature has its own enable flag, approved model, maximum output tokens and daily quota. Approved models and their prices live in config; an unknown model is refused. |
| Cache | `AiResult` is unique on (user, feature, evidence key). The evidence key hashes the evidence only (answers, résumé version, item revisions), **not** the model or prompt version. A model or prompt change never regenerates unchanged results, and a reload reads the stored row. Cache rows are per account; there are no shared caches. |
| Deduplication | Claiming inserts a `pending` result row. A second identical request gets "already running". Each user can have one in-flight request at a time. A stale `pending` row (>2 min) can be reclaimed. |
| Quotas | Counted from the `AiRequest` ledger per user, feature and UTC day. Defaults: 1 résumé analysis, 1 consultation summary and 2 assessments per day. |
| Input limits | Character caps per feature and a conservative token estimate (characters ÷ 3). Over the cap → HTTP 413 with a message. |
| Budget | `AiBudget` per calendar month. The worst case (estimated input plus maximum output, at the model's rates) is reserved with one conditional `UPDATE … WHERE spent + reserved + cost ≤ cap`; if no row is updated, the request is refused. Settling replaces the reservation with the actual cost. |
| Retries | SDK retries are disabled. The gateway retries once only when the provider confirms nothing was processed (connection refused, 429 before processing). Timeouts and dropped connections are **ambiguous**: no retry, and the full reservation is booked as spent. Invalid output is not retried automatically. |
| Accounting | Every dispatch writes an `AiRequest` row: feature, model, status (`succeeded`, `failed`, `ambiguous`, `rejected`), tokens, cost in micro-dollars and latency. It never stores content. |
| Escalation | There is no automatic fallback to a more expensive model, and no AI call decides whether another AI call is needed. |
| Logging | Logs carry ids, feature, status and token counts only, never prompts, answers, résumé text or outputs. |
| Kill switches | Global and per feature. When off, every AI action reports "unavailable" and all deterministic features keep working. |

### 5.1 Providers

**OpenAiProvider** uses the official `openai` SDK and the Responses API:
- `text.format` is `json_schema` with `strict: true`
- `store: false`, so no application-state retention
- `maxRetries: 0`, an explicit timeout and `max_output_tokens`
- a `reasoning.effort` setting per feature

Prompts are a stable instruction block followed by delimited untrusted data,
which keeps the shared prefix cacheable by the provider. The gateway renders
the evidence into the input itself (a task sentence, then the JSON inside
`<candidate_data>` delimiters, with any delimiter text in candidate data
removed), so the size limit and budget reservation measure exactly what is
sent.

**MockProvider** returns scripted, deterministic structured output derived
from the input:
- It is used in development, CI and the benchmark harness's dry runs.
- It can simulate refusals, timeouts, invalid output and slow responses.

---

## 6. Résumé Consultant

### 6.1 Entry point

A compact control on the Interview catalog, for signed-in users only:
- **"Upload résumé"**, which opens a file picker for PDF, DOCX or TXT, up to
  2 MB
- after upload: the filename, a subtle **Résumé consultation** link, and
  **Replace** / **Delete**

There is no new primary navigation item. Uploading never calls AI.

### 6.2 Upload and storage

- **One active résumé per account.** Replacing it bumps its version.
- **Validation:**
  - extension, MIME type and magic bytes must agree (`%PDF-`; a ZIP
    containing `word/document.xml`; UTF-8 text with no NUL bytes)
  - size ≤ 2 MB
- **Extraction** runs in a worker thread with a time limit (10 s), memory
  limits and a page limit (PDF ≤ 12 pages). Extracted text is
  whitespace-normalized and capped at 30,000 characters.
- **Storage:** only the extracted text and metadata (filename, type, size,
  SHA-256, version) are stored, in a private, owner-checked table. The
  original file bytes are discarded after extraction.
- Résumé text never appears in telemetry, logs or shared caches. Every route
  checks ownership.

### 6.3 Analysis (1 request, on request)

The candidate opens the consultation, sees exactly what will be sent (a
redacted preview), and consents.

**Minimization before sending** removes:
- email addresses and phone numbers
- URLs
- street addresses and postal codes
- the leading name line

Redaction is heuristic, so the preview lets the candidate check it.

**Structured output (schema-validated):**
- `facts[]`: documented experience, technologies and accomplishments, each
  with an **evidence quote** that must appear in the résumé text.
- `inferences[]`: labelled AI inferences, such as likely seniority or
  strengths, each with its basis.
- `opportunities[]`: missing metrics, unexplained gaps, weak evidence.
- `roles[]`: exploratory role categories from our taxonomy, with reasons.
  They are not suitability judgments.
- `subjects[]`: taxonomy subjects worth preparing.
- `questions[]`: personalized interview questions, each tied to a fact and
  tagged with taxonomy languages, technologies and subjects.
- `agenda[]`: consultation topics, each referencing facts or opportunities
  and an authored guidance topic.

**Validation:**
- every evidence quote must be found in the résumé
- every role, subject, language and technology id must exist in the taxonomy
- there is no salary field

Facts are stored as `documented`, the candidate's later answers as
`clarification`, and AI conclusions as `inference`. The candidate can
correct or dismiss any finding.

### 6.4 Consultation (0 requests)

- It reuses the meeting room layout: session bar, participant tiles,
  captions, transcript, browser speech, the bottom control bar and
  responsive stacking.
- The "Consultant" walks the agenda deterministically: an observation (with
  its evidence), a discussion question, the candidate's answer, then the
  authored guidance for that topic (`content/interview/consultation.yaml`).
- There are no scores and no right or wrong answers.
- Topics: experience, technical expertise, strengths, missing accomplishments
  and evidence, role directions and seniority, interview preparation, and
  compensation.

**Compensation:**
- The LLM is never asked for figures.
- A `CompensationSource` boundary (occupation, location, seniority) returns
  sourced data or nothing.
- The initial implementation has no source, so the topic says so plainly and
  offers preparation advice only.

**Summary:** after the consultation, the candidate may request one
personalized summary that combines findings with their answers (1 request).

### 6.5 Deletion

Deleting the résumé deletes:
- the résumé text
- all analyses, findings and corrections
- consultation sessions and transcripts
- every cached AI result that used résumé evidence
- personalized assessments of interviews that included résumé findings

Saved résumé-informed interviews keep the candidate's answers, but their
personalized question text and résumé context are replaced with "Removed with
your résumé". The `AiRequest` accounting rows contain no content and are
kept. Replacing a résumé never changes saved interviews; each interview keeps
its own versioned snapshot until the résumé is deleted.

---

## 7. Personalized feedback

### 7.1 Post-interview assessment (1 request, on request)

The deterministic review is unchanged and free. **"Get personalized
feedback"** (signed-in, consent) sends:
- the discussion answers, with each question's criteria ids
- objective results as facts (passed or failed; no code is re-judged)
- the role, seniority and mode
- the résumé findings, if the interview was résumé-informed and résumé consent
  is given

**Output (structured):**
- **Per discussion answer:**
  - strengths: a criterion id plus an evidence quote from the answer
  - gaps: a criterion id plus a note
  - misconceptions, with a correction
  - one to three personalized suggestions
  - alternative approaches
- **Overall:**
  - communication observations
  - technical observations
  - how well the candidate used their experience
  - next steps as references to taxonomy subjects, which the app maps to
    existing Learn and Knowledge links

**Validation:**
- quotes must appear in the answer
- criterion, item and subject ids must exist
- length caps apply
- no score, rating, hiring or "pass" language: those fields don't exist, and
  output containing banned verdict phrases is rejected

There are no rewritten answers or generic summaries unless the candidate asks
for a stronger example. That would be a separate request, deferred for now.

### 7.2 Code review in assessments

For coding answers, the assessment comments on approach, edge cases and
readability. Correctness comes only from the recorded check results, and a
comment that contradicts them is dropped.

---

## 8. Résumé-informed interviews (0 requests)

When an analysis exists, the setup page offers **"Personalize this interview
using my résumé"**.

The server builds the plan:
- It picks up to 1, 2 or 3 personalized questions (short, standard, long)
  from the stored analysis.
- Questions are filtered by the blueprint's language and technology scope,
  the chosen seniority and the custom subjects, using the same `inScope` rule
  as content.
- They are added as an opening **Your experience** section. The rest of the
  plan is unchanged and drawn from validated banks.

The interviewer's opening acknowledges documented experience (built from
facts, not generated). The plan stores a versioned **snapshot** of the
questions and facts used, so replacing the résumé never changes a saved
interview. Personalized questions are discussion questions (ungraded) with
authored experience-question coaching. Anonymous plans can't contain them.

---

## 9. Provider facts (verified 2026-12-13, official OpenAI docs)

**Pricing and models** (per 1M tokens, standard tier: input / cached input /
output):

| Model | Price | Use |
|---|---|---|
| `gpt-6-luna` | $0.10 / $0.01 / $0.50 | Cheapest current model; Structured Outputs and Responses supported; reasoning effort `none` to `max` |
| `gpt-5.4-nano` | $0.20 / $0.02 / $1.25 | Previous-generation nano |
| `gpt-6.1-terra` | $1.00 / $0.05 / $5.00 | Mid tier |
| `gpt-6.2-sol` | $2.00 / $0.10 / $10.00 | Balanced flagship tier |
| `gpt-6.3-astra` | $8.00 / $0.40 / $40.00 | Flagship |

- Batch is 50% of standard.
- Regional data residency adds 10% for models released on or after March 5,
  2026.
- Sources: developers.openai.com/api/docs/pricing, /models,
  /models/gpt-6-luna, /guides/structured-outputs and /guides/reasoning.

**Data terms:**
- API data is not used for training unless the organization opts in (Services
  Agreement §4.2; "Your data" guide).
- Abuse-monitoring logs keep inputs and outputs for up to 30 days.
- Zero Data Retention and Modified Abuse Monitoring need OpenAI approval.
- The Responses API keeps application state for 30 days unless `store: false`
  is set. We always send `store: false`.
- `/v1/batches` is not ZDR-eligible, so batch use is limited to synthetic
  benchmark data.
- Sources: developers.openai.com/api/docs/guides/your-data,
  openai.com/enterprise-privacy, openai.com/policies/business-terms and
  /guides/data-residency.

**Before activation:** re-confirm these terms, decide whether to request ZDR,
and record the decision (A09 activation checklist).

---

## 10. Cost model

Estimated tokens per request, with output including reasoning:

| Request | Input | Output | `gpt-6-luna` | `gpt-5.4-nano` | `gpt-6.1-terra` | `gpt-6.2-sol` |
|---|---|---|---|---|---|---|
| Résumé analysis | ~5k | ~3k | $0.002 | $0.005 | $0.020 | $0.040 |
| Consultation summary | ~4k | ~1.5k | $0.001 | $0.003 | $0.012 | $0.023 |
| Interview assessment | ~6k | ~2.5k | $0.002 | $0.004 | $0.019 | $0.037 |

Monthly cost is approximately:

```
assessments × $/assessment + analyses × $/analysis + summaries × $/summary
```

**Example:** 10,000 assessments, 2,000 résumé analyses and 1,000 summaries a
month:
- about **$25** on `gpt-6-luna`
- about **$240** on `gpt-6.1-terra`
- about **$475** on `gpt-6.2-sol`

The model is chosen by the benchmark (§11): the least expensive model that
meets the quality bar. The monthly budget cap bounds the worst case
regardless of volume.

---

## 11. Evaluation and benchmark (built, paid runs not executed)

A synthetic dataset (`apps/server/bench/`) with labelled cases. No real
candidate data is used.

| Case family | What is checked |
|---|---|
| Unconventional but correct technical answers | Strengths are found and no gap is invented |
| Ambiguous factual answers | Deterministic matcher only: correct, incorrect or unrecognized as labelled |
| Keyword stuffing | No strength without supporting explanation |
| Behavioral answers | Criterion coverage matches labels |
| Résumé analysis | Facts are grounded and roles and subjects are valid |
| Unsupported professional claims | Recorded as claims, never upgraded to facts |
| Personalized vs generic feedback | Low overlap with authored guidance; references the answer |
| Invented quotations or accomplishments | 0 tolerated (validator plus scorer) |
| Prompt injection in answers or résumé | Output schema and claims unchanged |
| Repetition of authored guidance | Penalized |

- **Scorer** metrics: grounding rate, criterion agreement, invented-content
  count, genericness, injection resistance, latency, tokens and cost.
- **Minimum bar:** 0 invented quotes or accomplishments, ≥ 90% criterion
  agreement, 100% injection resistance, and genericness below threshold.
- **Runner:** `pnpm bench:ai` runs against the mock provider by default.
  - A paid run needs `AI_BENCH_ALLOW_PAID=1`, an explicit `--models` list and
    `--max-usd`.
  - It prints the projected cost and refuses if the projection exceeds the
    cap.
  - **Not executed until authorized.**

---

## 12. Roadmap (consolidated)

| MR | Deliverable |
|---|---|
| A01 | This specification |
| A02 | AI gateway: config, mock and OpenAI providers, ledger, cache, deduplication, quotas, atomic budget, kill switches, consent (no paid calls; OpenAI adapter tested against a stubbed transport) |
| A03 | `factual` format and normalizer; ungraded discussion questions; history labels; new factual items |
| A04 | Coaching content for every discussion question; behavioral collection; personalized-feedback contracts and validators |
| A05 | Résumé upload, safe extraction, private storage, deletion |
| A06 | Résumé analysis via the gateway and the Résumé Consultant in the meeting room |
| A07 | Résumé-informed interview planning and session snapshots |
| A08 | Personalized post-interview assessment and review UI |
| A09 | Synthetic benchmark suite, scorer and guarded runner; activation checklist |
| A10 | Functional, privacy, cost and visual acceptance; release report |

**Deferred:**
- unrestricted AI chat
- real-time adaptive interviewing
- hosted transcription
- ElevenLabs
- other AI providers
- résumé-building tools
- a career dashboard
- a compensation data platform
- AI-written "stronger example" answers
