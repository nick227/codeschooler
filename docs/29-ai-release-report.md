# 29 — AI integration release report (A01–A10)

Spec: [`27-ai-coach-spec.md`](27-ai-coach-spec.md). Activation:
[`28-ai-activation-checklist.md`](28-ai-activation-checklist.md).

**Paid AI is off.** No paid request, paid benchmark or real-candidate
transmission has been made. Every AI feature was built and tested against the
scripted mock provider.

## 1. Status

| MR | Commit | Delivered |
|---|---|---|
| A01 | `c584971` | Revised specification and request policies |
| A02 | `49d0468`, `da55177` | Gateway: mock and OpenAI providers (no SDK retries), result cache by evidence, dedupe, one in-flight request per user, daily quotas, atomic monthly budget, ledger with ambiguous-charge accounting, kill switches, consent |
| A03 | `5ea0b59` | `factual` format (correct / incorrect / unrecognized, conservative normalization), 29 factual items; discussion questions ungraded |
| A04 | `451d12d` | Authored coaching on all 34 discussion questions; Behavioral and Professional interview (8 questions); feedback contract and validator |
| A05 | `0a24240` | Résumé upload (PDF, DOCX, TXT), isolated extraction worker, private storage, deletion |
| A06 | `17acd76` | Résumé Consultant in the meeting room; redacted preview; one analysis; correctable findings; optional summary |
| A07 | `63180e7` | Résumé-informed interviews from the stored analysis; plan snapshot; redaction on deletion |
| A08 | `2093712` | Personalized post-interview feedback on the review |
| A09 | `69e2064` | Synthetic benchmark, scorer, guarded runner, activation checklist; **fix: evidence now reaches the provider** |
| A10 | this commit | Live acceptance, setup clarity note, report |

## 2. Request budget (verified)

Counted in the gateway ledger during the live HTTP run (real server and
database, mock provider):

| Workflow | Target | Measured |
|---|---:|---:|
| Standard interview and review | 0 | 0 |
| Résumé upload | 0 | 0 |
| Résumé analysis | 1 | 1 |
| Consultation | 0 | 0 |
| Consultation summary | 1 | 1 |
| Résumé-informed interview | 0 | 0 |
| Personalized feedback | 1 | 1 |
| Reopening or re-requesting a stored result | 0 | 0 |

## 3. Privacy and safety checks

- Ownership: every résumé, consultation and feedback route is scoped to the
  signed-in user; another user's interview returns 404.
- Résumé text: validated by magic bytes, 2 MB / 12 pages, extracted in a
  resource-limited worker with a timeout; errors never echo content. Never in
  telemetry or logs: the live server log was searched for résumé and answer
  text (0 matches; only method and URL are logged).
- Sent to the provider: résumé text with name, emails, phones, links and
  addresses removed, shown to the candidate first. Résumé-derived interview
  questions go into feedback only with résumé consent as well.
- Candidate text is delimited data; injection cases in tests and the
  benchmark leave the output schema and verdict rules intact.
- Validators drop fabricated quotes, unknown ids, salary figures,
  employability judgments and code-correctness claims; verdict language
  rejects the whole output.
- Deletion: deleting the résumé removes it, the consultation, the analysis,
  the summary and feedback on résumé-informed interviews, and replaces the
  résumé text in those interviews' snapshots and transcripts. Deleting an
  interview removes its feedback. Replacing the résumé never changes a saved
  interview.

## 4. Tests

- `pnpm check` passes: content gate, evaluators (729), server (521, plus 15
  older fixture cases the server can't run), web (46), interview engine (12),
  build, and 80 browser tests.
- New for this release:
  - server: gateway 13, provider 7, assessment contract 8, extraction 6,
    redaction 4, upload 6, consultation 8, résumé-informed 6, feedback 5,
    benchmark harness 3
  - browser (Chrome and Firefox): résumé 3, consultation 5, feedback 3
- Live stack (real server, database, mock AI): the HTTP flow above, plus
  the browser flow (consent, analysis, personalized setup, room, answer) in
  Chrome and Firefox (`apps/web/e2e-live/ai-acceptance.mjs`). Test accounts
  were removed afterwards.

Screenshots: `docs/screenshots/ai/` (findings, consultation room, phone
layout, review with feedback).

## 5. Estimated operating cost

Per request on `gpt-6-luna` (cheapest approved): résumé analysis about $0.002,
summary $0.001, feedback $0.002 (docs/27 §10). With 10,000 feedback requests,
2,000 analyses and 1,000 summaries a month: about **$25** on `gpt-6-luna`,
**$240** on `gpt-6.1-terra`, **$475** on `gpt-6.2-sol`. The monthly budget cap
bounds the worst case. The benchmark's projected worst case for three models
over the current cases is **$0.25**.

## 6. Limitations

- The benchmark set is small (11 AI cases, 6 deterministic). Grow it before
  trusting small differences between models.
- The mock provider shows the flow works, not model quality; mock scores are
  below the bar by design.
- Redaction is pattern-based and can miss unusual formats; the preview and
  re-upload are the safeguard.
- Scanned (image-only) PDFs aren't supported; no OCR.
- No compensation data source: the consultant says so instead of quoting
  figures.
- Feedback is per interview, not a conversation; unrestricted chat is
  deferred.
- Factual questions only recognise authored answers; anything else is
  "Not matched", never wrong.

## 7. Minimal activation plan

1. Re-confirm OpenAI data terms; decide on Zero Data Retention.
2. Approve a benchmark cap; run `pnpm bench:ai` on 2–3 cheap models; pick the
   least expensive that meets the bar.
3. Enable one feature (feedback) for internal accounts with a small monthly
   cap and the OpenAI project limit set as a second guard.
4. Review a week of ledger rows and sampled outputs; then widen.

Each step needs explicit authorization (docs/28).
