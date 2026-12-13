# Database schema changes

Prisma holds user state only (CLAUDE.md, Architecture Deviations). The schema
is `packages/db/prisma/schema.prisma`, and it is applied the project's
established way: **`pnpm db:push`** (also run by `pnpm bootstrap` and by CI
against a fresh database). There is no migrations folder. Every change below
is additive: new tables and new relation fields on `User`, with no columns
dropped, renamed or narrowed. Applying them loses no data.

| Commit | Change | Purpose |
|---|---|---|
| `32f5b8e` (P8–P11) | `ProjectDraft` | Versioned multi-file project drafts |
| `a7e54f5` (I05) | `InterviewSession`, `InterviewResponse` | Interview sessions, kept apart from curriculum progress |
| `49d0468` (A02) | `AiConsent`, `AiRequest`, `AiResult`, `AiBudget` | AI consent, request ledger, cached results, monthly budget |
| `0a24240` (A05) | `Resume` | One private résumé per account (extracted text only) |
| `17acd76` (A06) | `ResumeConsultation` | Consultation progress and answers |
| `fd514d5` (AI operations) | `AiCacheHit` | Cache hits per month and feature; no user or content |
| (security hardening) | `AdminAuditEvent` | Append-only administrative audit trail; no foreign key, no request content |

The authorization release added no schema change. The hardening release
adds `AdminAuditEvent`, which is additive: one new table with two indexes.
The seed no longer creates privileged accounts by default and still refuses
`NODE_ENV=production` (docs/31).

## Applying to a deployed database

1. Back up the database.
2. Preview the change without applying it:
   `cd packages/db && node --env-file=../../.env node_modules/prisma/build/index.js migrate diff --from-url "$DATABASE_URL" --to-schema-datamodel prisma/schema.prisma --script`
   Expect only `CREATE TABLE` and `ADD CONSTRAINT` statements for the
   tables above. Stop if it shows any `DROP` or column change.
3. Apply: `pnpm db:push`.
4. Re-run step 2; it should print `-- This is an empty migration.`
5. Do not run `pnpm db:seed` against a deployed database.

Verified 2026-12-13: CI creates the full schema with `pnpm db:push` on an
empty MySQL 8 database. For `AdminAuditEvent`, step 2 against the
development database showed exactly one `CREATE TABLE` (no `DROP` or
`ALTER`); after applying it, step 4 printed an empty migration.

## Shared development databases

`db push` makes the database match the schema of the branch you run it from.
If several branches or agents share one database, a push from a branch that
lacks someone else's new column will drop it. When sharing a database,
preview with step 2 first, and apply a purely additive change with only the
`CREATE TABLE` from that preview. `AiCacheHit` and `AdminAuditEvent` were added this way.
