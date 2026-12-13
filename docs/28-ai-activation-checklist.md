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
