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
| (interview MR1) | `InterviewSession.activeDurationMs` | Additive `Int @default(0)` column tracking active interview duration excluding time away |
| (Knowledge MR3) | `ReadingProgress` | Knowledge reading activity (visits, position, marked read), separate from evidence and mastery |
| (Profiles) | `User.username`, `User.avatarKey`, `User.isPublic` | Optional public username and avatar plus profile visibility; username is nullable and unique |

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

## Railway production (2026-12-13)

Railway project `codeschooler`, environment `production`. It deploys
automatically from GitHub `main`.

| Service | Public URL | Rebuilds when these change |
|---|---|---|
| web | https://codeschooler.up.railway.app | `apps/web/**`, `packages/**`, `package.json`, `pnpm-lock.yaml` |
| server | https://api-codeschooler.up.railway.app | `apps/server/**`, `packages/**`, `content/**`, `package.json`, `pnpm-lock.yaml` |
| MySQL | private network only | |

- **Schema:** the server's pre-deploy command is `pnpm db:push`, so every
  deploy syncs the schema before the new version starts. `db push` refuses
  any change that would lose data, and the deploy then fails instead of
  dropping anything. A destructive change needs a deliberate, manual
  migration.
- **History:** until 2026-12-13 nothing applied the schema, and the
  production database had no tables, so registration and sign-in couldn't
  work. The full schema was created with `prisma db push` inside the
  server container (the database was empty, so nothing was lost) and
  verified as an empty diff. The pre-deploy command and the wider rebuild
  triggers were added at the same time. Before that, changes limited to
  `packages/` or `content/` didn't redeploy.
- **Accounts:** production has no privileged accounts and never had the
  legacy seed accounts. To get an administrator: register on the public
  site, then run, from a machine linked to the project:
  `railway ssh --service server -- sh -c "cd /app && pnpm admin:role set <email> ADMIN"`.
- **AI:** open beta, as in development (docs/28). The server has
  `AI_ENABLED=true`, `AI_PROVIDER=openai`, `AI_MODEL=gpt-6-luna`,
  `AI_MONTHLY_BUDGET_USD=5`, `AI_ACCESS=public` and `OPENAI_API_KEY` as
  service variables. Turn it off with `AI_ENABLED=false` (this redeploys).
- **Read-only schema check:**
  `railway ssh --service server -- sh -c 'cd /app/packages/db && npx --no-install prisma migrate diff --from-url "$DATABASE_URL" --to-schema-datamodel prisma/schema.prisma --script'`
  should print an empty migration.

### Profile schema rollout (2026-12-18)

The profile server deploy was blocked because Prisma warned that adding the
unique `User.username` index could lose data. The production `User` table was
verified to have none of the three profile columns, so the change was additive:
nullable `avatarKey`, `isPublic BOOLEAN NOT NULL DEFAULT true`, nullable
`username`, and its unique index. These were applied without disabling the
`db:push` safety guard, then the server was redeployed. The pre-deploy
`pnpm db:push` now reports the database is in sync.

### Creator profiles

Adds only nullable `User.headline` (120 characters), `bio` (1000 characters),
`skills` (JSON), `links` (JSON), and `featuredEntryId` (string). Existing
`displayName` is reused, independently of `username`. No backfill is needed;
old profiles receive empty skills/links and an avatar-derived cover.

`featuredEntryId` is an application-validated reference to an owned, published,
non-hidden `CommunityEntry`. It deliberately has no cascading foreign key:
deleting, unpublishing or hiding the entry makes the profile omit the feature.
No content is copied. The follow graph comes from PR #90 without modification.

Use the existing additive schema preview and deployment workflow above. Tests
for this change use a separate local database, not the shared development DB.
