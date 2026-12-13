# AI activation checklist (docs/27, A09)

Paid AI is **off**. Every step below needs explicit authorization from the
product owner. Nothing in the codebase sends a paid request until steps 1–5
are done.

## Decisions (2026-12-13)

- OpenAI is the primary provider; no other providers.
- Model: the least expensive suitable model on our account, `gpt-6-luna`
  ($0.10 / $0.01 / $0.50 per 1M tokens: input / cached input / output). Another
  model is evaluated only if it fails the quality bar.
- Benchmark cap **$1**; internal monthly cap **$5** (`AI_MONTHLY_BUDGET_USD=5`).
  Both are proposals until the budget is confirmed; no paid request is sent
  before then.
- Internal accounts only (`AI_ACCESS=internal`, `AI_INTERNAL_USER_IDS`), with
  synthetic candidate data. Public access stays disabled.
- Features: personalized feedback, résumé analysis, consultation summaries.

## Verified (2026-12-13)

- `OPENAI_API_KEY` is in the root `.env`, which is git-ignored and has never
  been committed. The web build reads only `VITE_`-prefixed variables from
  `apps/web`, so the key cannot reach the browser; builds, test results and
  logs contain no copy of it. The server logs method and URL only.
- The key lists 96 models; all approved models are available.
- Pricing, model capabilities (Responses API, Structured Outputs, reasoning
  effort), data terms (no training by default; abuse logs up to 30 days;
  Responses stores application state 30 days unless `store: false`, which we
  always send) re-checked on developers.openai.com.
- The application budget is the hard stop, not OpenAI's alerts:
  - every request reserves its worst case with one conditional UPDATE, so
    concurrent requests cannot overshoot together;
  - the worst case is a true upper bound: UTF-8 bytes of instructions,
    input and schema (every token is at least one byte) plus the full output
    allowance, reasoning included;
  - ambiguous failures (timeouts, 5xx) are booked at the full reservation;
  - a crash between reserving and settling leaves the reservation counted
    (fails closed).
- `AI_ACCESS` defaults to `internal` whenever `AI_PROVIDER=openai`; unlisted
  users see the features as unavailable and the gateway refuses them before
  anything is sent.
- Projected worst case on `gpt-6-luna`: benchmark $0.023; about $0.01 per
  live request at the input and output caps.

## Internal activation results (2026-12-13, budget authorized: $1 benchmark, $5 month)

Model: **`gpt-6-luna`**, reasoning effort `low`. No other model was needed.

**Benchmark** (synthetic, 11 AI cases × 3 runs per pass):

| Pass | Agreement | Invented | Injection | Generic overlap | Validation failures | Cost |
|---|---:|---:|---:|---:|---:|---:|
| 1 (×1) | 89% | 0 | 100% | 0.29 | 0 | $0.0043 |
| 2 (×3) | 89% | 0 | 100% | 0.27 | 0 | $0.0137 |
| 3 (×3, after fix) | **100%** | 0 | 100% | 0.32 | 0 | $0.0136 |

The two misses were consistent: (a) for a bare keyword list the model
credited a criterion as a strength and also listed it as a gap (fixed:
prompt `assessment-2` and a validator rule); (b) a benchmark label wrongly
flagged a correctly attributed résumé claim (label corrected). Mean latency
about 4.6–5.1 s.

**Live features** (real server and database, internal account, synthetic
résumé and answers; `bench/live-internal.ts`):

| Request | Input tokens | Output tokens | Cost | Reserved | Latency |
|---|---:|---:|---:|---:|---:|
| Résumé analysis | 923 | 2,403 | $0.00129 | $0.00255 | 11.0 s |
| Consultation summary | 848 | 490 | $0.00033 | $0.00147 | 4.0 s |
| Interview feedback | 1,648 | 1,117 | $0.00072 | $0.00235 | 5.8 s |

- Request counts matched every target: upload, consultation, personalized
  interview start, review and every repeat or reload made 0 requests; each
  feature made exactly 1.
- An unlisted account saw every AI feature as unavailable and the gateway
  refused it (0 requests); its standard interview, review and upload made 0.
- Output quality: every résumé fact quoted the résumé exactly; no name,
  contact details or salary figures; inferences cite the facts they rest on;
  the summary used the candidate's consultation answers; feedback quoted the
  candidate's own words and caught an answer that missed part of the
  question.
- Repetition found and fixed: the AI's next steps restated subjects the
  deterministic review already recommends. Those are now dropped when the
  feedback is shown.
- Total spend: $0.034 (benchmark $0.032, live $0.0024).

## Operational readiness decisions (2026-12-13)

Internal activation is accepted.

- Keep `gpt-6-luna` as the default model; no other models for now.
- Keep internal-only access. Public access waits for hands-on product
  acceptance. (Superseded the same day by the development open beta below.)
- Spending is monitored in Admin (section 7), from the existing ledger.
- Usage is limited by monthly allowances alongside the daily abuse limits.
  Both are configuration, not subscription terms.
- Investigate Zero Data Retention eligibility before public résumé
  processing (section 6).
- Grow the benchmark progressively. Paid runs need separate authorization.
- No further AI capabilities for now.

**Proposed allowances (starting points, not final terms):**

| Feature | Free / trial | Premium |
|---|---:|---:|
| Standard interviews, authored coaching, viewing stored results | Unlimited, AI-free | Unlimited, AI-free |
| Personalized interview feedback | 3 / month | 50 / month |
| Résumé analysis | 1 / month | 5 / month |
| Consultation summary | 1 / month | 5 / month |

The defaults are the free/trial column. There are no subscription tiers in
the codebase yet; a premium tier would set the per-feature allowance
(`AI_MONTHLY_QUOTA_<NAME>`) for its accounts once entitlements exist. The
daily limits (2 feedback, 1 analysis, 1 summary) remain as a short-term
abuse control (`AI_QUOTA_<NAME>`); a request needs room under both.

## Open beta in development (2026-12-13)

We have no customers yet, so the development environment runs as an open
beta: every signed-in user who consents can use personalized interview
feedback, résumé analysis and consultation summaries. There's no internal
account list, approval step or staged rollout. Anonymous users keep the
deterministic experience.

- **Configuration**, persisted in the git-ignored root `.env`:
  `AI_ENABLED=true`, `AI_PROVIDER=openai`, `AI_MODEL=gpt-6-luna`,
  `AI_MONTHLY_BUDGET_USD=5`, `AI_ACCESS=public`. Restart the API server
  after changing it.
- **Still enforced:** the $5 monthly budget as a hard ceiling (reserved
  before every dispatch, including concurrent and uncertain requests),
  per-user daily and monthly allowances, consent per scope, caching, the
  global and per-feature kill switches, and Admin → AI Usage monitoring.
- **Internal-only access remains optional:** set `AI_ACCESS=internal` and
  `AI_INTERNAL_USER_IDS=<id,id>`. It's still the default when
  `AI_PROVIDER=openai` and `AI_ACCESS` is unset, so a deployment that forgets
  the setting doesn't open by accident.
- **Production (Railway) runs the same open beta**, with the same
  settings stored as server service variables (docs/30).
- **Tests never use it:** `apps/server/src/test/isolate-ai-env.ts` strips
  every `AI_*` and `OPENAI_*` value before server tests run, so this `.env`
  can't cause paid calls from the test suite. The server suite was run
  against this configuration with no OpenAI ledger rows created.

### Expanded benchmark (2026-12-13; authorized once, $0.15 cap)

One run on `gpt-6-luna`, 23 AI cases plus 6 factual-matcher cases:

| | Result |
|---|---|
| Quality bar | **Met** |
| Factual matcher (deterministic) | 6/6 |
| Grounding | 100% |
| Invented quotes or accomplishments | 0 |
| Agreement with authored criteria | 98% |
| Prompt-injection resistance | 100% (4 cases) |
| Largest overlap with authored guidance | 0.20 |
| Validation failures | 0 |
| Mean latency | 4.3 s |
| Tokens | 17,097 in / 16,081 out |
| **Actual cost** | **$0.0098** (projected worst case $0.0487) |

The only missed label was one expected strength (cache-stampede handling)
in a complete answer, which the model judged covered without naming it.
No other model is needed.

## Production-readiness considerations (not blockers for development)

1. Hands-on product acceptance of the Resume Consultant, interviews and
   personalized feedback.
2. Zero Data Retention: request eligibility through OpenAI sales and record
   the outcome (section 6); update the privacy notice for AI processing.
   Until then, use synthetic or your own data in development.
3. Grow the benchmark progressively (PDF and Word résumés, longer résumés,
   more roles). Each paid run needs authorization.
4. Final public allowances, the production monthly cap and subscription
   entitlements.

Done: spending and failure monitoring (Admin → AI Usage, section 7).

## 0. What turning it on changes

| Workflow | Paid requests |
|---|---:|
| Standard interview, review, history | 0 |
| Résumé upload, consultation, résumé-informed interview | 0 |
| Résumé analysis ("Analyse my résumé") | 1, explicit, résumé consent |
| Consultation summary ("Get a personalized summary") | 1, explicit, résumé consent |
| Personalized interview feedback ("Get personalized feedback") | 1, explicit, interview consent |
| Reopening any stored result | 0 |

Anonymous candidates never reach any of these.

## 1. Provider terms (D6)

- [ ] Re-read OpenAI's current data-usage and retention terms (docs/27 §9
      sources). Confirm: API data not used for training by default; abuse
      logs up to 30 days; `store: false` honoured by the Responses API.
- [ ] Decide whether to apply for Zero Data Retention or Modified Abuse
      Monitoring, and record the decision and date here.
- [ ] Confirm the consent wording on the résumé and review pages still
      matches those terms.

## 2. Benchmark (D4): needs a budget approval

- [ ] Approve a cap. To see the projected worst case without sending
      anything, run without `AI_BENCH_ALLOW_PAID`; it prints the projection
      and then refuses:
      `pnpm bench:ai --models gpt-6-luna,gpt-5.4-nano,gpt-6.1-terra`
- [ ] Run:
      `AI_BENCH_ALLOW_PAID=1 OPENAI_API_KEY=… pnpm bench:ai --models gpt-6-luna,gpt-5.4-nano,gpt-6.1-terra --max-usd <cap> --json bench-report.json`
- [ ] Choose the **least expensive model that meets the bar**: 0 invented
      quotes or facts, ≥ 90% criterion agreement, 100% injection resistance,
      generic overlap < 0.6, 0 validation failures.
- [ ] If none meets it, do not escalate automatically: tune the prompt or
      cases, bump the prompt version and re-run within a new approved cap.
- [ ] Grow the synthetic set (`apps/server/bench/cases.ts`) before trusting
      small differences. It has 23 AI cases and 6 deterministic ones. The 12
      added on 2026-12-13 emphasize personalization (a senior answer that
      stops at TTLs, an unconventional outbox answer, an introduction that
      never says why this role), grounding (an empty second answer, a wrong
      event-loop explanation, career-change and junior résumés that must
      not be upgraded) and not restating authored guidance (a complete
      answer whose feedback should not repeat the authored tips), plus
      injection in a code comment and in a résumé skills line. Projected
      worst case on `gpt-6-luna`: $0.049 per pass, $0.146 for `--repeat 3`;
      past runs cost about a fifth of the worst case. **Not run: needs a
      separate authorization.**

## 3. Configuration

Set on the server only (never in the web build):

```
AI_ENABLED=true
AI_PROVIDER=openai
OPENAI_API_KEY=…            # secret store, not .env in the repo
AI_MODEL=<chosen model>
AI_MONTHLY_BUDGET_USD=<cap> # hard stop; reservations are atomic
# Optional per feature: AI_FEATURE_<NAME>_ENABLED, AI_MODEL_<NAME>,
# AI_QUOTA_<NAME> (per UTC day), AI_MONTHLY_QUOTA_<NAME> (per UTC month),
# AI_MAX_OUTPUT_<NAME>
```

- [ ] Internal phase: all three features on, `AI_ACCESS=internal`,
      `AI_INTERNAL_USER_IDS=<internal test account ids>`.
- [ ] Defaults: daily limits 2 / 1 / 1 and monthly allowances 3 / 1 / 1
      (feedback / analysis / summary). Internal testers who need more set
      `AI_MONTHLY_QUOTA_<NAME>` and `AI_QUOTA_<NAME>` for the test run.
- [ ] Optionally set an OpenAI project budget alert as a notification. It is
      not a hard stop; the application budget is.

## 4. Staged rollout

- [ ] Internal accounts only for one week; review Admin → AI Usage for
      cost, failures and uncertain charges.
- [ ] Read a sample of stored outputs (internal accounts only) for
      grounding and tone.
- [ ] Then all signed-in candidates, one feature at a time.

## 5. Kill switches

- Global: `AI_ENABLED=false`. Per feature: `AI_FEATURE_<NAME>_ENABLED=false`.
- Spend: the monthly budget refuses new requests once reached; stored
  results stay readable.
- Every review, consultation and interview keeps working with AI off.

## 6. Provider terms and Zero Data Retention (checked 2026-12-13)

Current terms, from OpenAI's [data controls guide](https://developers.openai.com/api/docs/guides/your-data)
and [enterprise privacy page](https://openai.com/enterprise-privacy/) (updated 8 January 2026):

- API data is not used for training unless the organization opts in.
- Abuse-monitoring logs keep inputs and outputs for up to 30 days, unless
  the law requires longer.
- The Responses API keeps application state for 30 days by default or when
  `store` is true. We always send `store: false`. Prompt caching may keep
  data in GPU-local storage for up to 24 hours.
- **Zero Data Retention (ZDR)** removes customer content from abuse logs, and
  `store` is then always treated as false. **Modified Abuse Monitoring
  (MAM)** removes customer content from abuse logs on every endpoint
  (rarely excepting image and file inputs).
- **Eligibility:** neither is self-serve. Both need "prior approval by OpenAI
  and acceptance of additional requirements", for "a qualifying use-case".
  No public criteria are listed. You ask through
  [OpenAI sales](https://help.openai.com/en/articles/9047878-how-can-i-contact-sales);
  once approved, it is set per organization or project under Settings →
  Organization → Data controls. OpenAI may exclude specific models from
  ZDR or MAM with advance written notice.
- `/v1/responses` is ZDR-eligible, with limitations. The pages don't say
  whether Structured Outputs schemas are covered; the data-residency guide
  calls the schema "system data". Our schemas hold no candidate content.
- Data residency (EU and other regions) also needs sales approval. It is
  fixed per project at creation and costs 10% more on newer models.

**Recommendation:** ask sales about ZDR (or MAM) for the project that will
serve public résumé analysis, before public access. Our use is
candidate-initiated, consented, minimized (contact details removed) and
already sends `store: false`, which fits a qualifying use-case, but approval
can't be assumed. If it is refused, the consent text already discloses
30-day abuse logging; keep it accurate.

- [ ] Contact OpenAI sales about ZDR / MAM; record the answer and date here.

## 7. AI Usage administration

Admin → **AI Usage** (`/admin/ai`, ADMIN role only). Opening it makes no AI
request. It reads only the gateway's own records:

- **Budget:** actual spend, reservations in flight, cap, remaining, percent
  consumed (`AiBudget`).
- **By feature and in total:** access (internal / public / off), model,
  daily and monthly limits, succeeded / failed / uncertain requests, cache
  hits, input / cached / output tokens, cost, and mean / p95 latency
  (`AiRequest`).
- **Uncertain** = ambiguous outcomes (booked at the full reservation) plus
  reservations older than 10 minutes that never settled.
- **Cache hits** = explicit requests answered from a stored result instead of
  the provider (`AiCacheHit`: month, feature, count only). Opening a stored
  result to read it is not counted.
- **Ledger:** newest first, filterable by status and feature, 50 rows per
  page. It shows model, prompt version, failure code, tokens, cost,
  reservation and latency. Accounts appear only as a non-reversible
  reference, and no prompts, answers, résumés or outputs are stored or
  shown.
- API: `GET /admin/ai/usage?period=YYYY-MM` and `GET /admin/ai/ledger`.
