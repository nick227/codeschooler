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

## Remaining blockers for public access

1. Record the Zero Data Retention decision (section 1) and update the
   privacy notice for AI processing.
2. Grow the benchmark well beyond 11 AI cases (more roles, weaker answers,
   longer résumés, PDF and DOCX extraction) and re-run before opening up.
3. Decide public quotas and the public monthly cap (D5); today's defaults
   are 2 feedback, 1 analysis and 1 summary per user per day.
4. Add an internal view or alert for the ledger (ambiguous charges,
   failures, spend against the cap); today it is read from the database.
5. Then set `AI_ACCESS=public`.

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
- [ ] Grow the synthetic set (`apps/server/bench/cases.ts`, currently 11 AI
      cases and 6 deterministic ones) before trusting small differences.

## 3. Configuration

Set on the server only (never in the web build):

```
AI_ENABLED=true
AI_PROVIDER=openai
OPENAI_API_KEY=…            # secret store, not .env in the repo
AI_MODEL=<chosen model>
AI_MONTHLY_BUDGET_USD=<cap> # hard stop; reservations are atomic
# Optional per feature: AI_FEATURE_<NAME>_ENABLED, AI_MODEL_<NAME>,
# AI_QUOTA_<NAME>, AI_MAX_OUTPUT_<NAME>
```

- [ ] Internal phase: all three features on, `AI_ACCESS=internal`,
      `AI_INTERNAL_USER_IDS=<internal test account ids>`.
- [ ] Keep the default daily quotas (assessment 2, résumé analysis 1,
      summary 1) until usage data says otherwise (D5).
- [ ] Optionally set an OpenAI project budget alert as a notification. It is
      not a hard stop; the application budget is.

## 4. Staged rollout

- [ ] Internal accounts only for one week; review `AiRequest` rows for
      cost, failures and ambiguous charges (`charged: unknown`).
- [ ] Read a sample of stored outputs (internal accounts only) for
      grounding and tone.
- [ ] Then all signed-in candidates, one feature at a time.

## 5. Kill switches

- Global: `AI_ENABLED=false`. Per feature: `AI_FEATURE_<NAME>_ENABLED=false`.
- Spend: the monthly budget refuses new requests once reached; stored
  results stay readable.
- Every review, consultation and interview keeps working with AI off.
