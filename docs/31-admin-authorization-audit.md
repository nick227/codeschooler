# Administrative authorization audit (2026-12-13)

## Finding

All 16 `/admin/*` operations (Content Studio: content list, create, read,
update, delete, validate, publish and generate; categories, tags and skills;
AI usage and ledger) required only a valid session. **Any signed-in account
could create, edit, publish or delete Content Studio items and taxonomy.**
The AI usage endpoints had their own handler-level ADMIN check.

Impact was limited to Content Studio's own database tables. Learners are
served the YAML curriculum in `content/` through `learning-engine`; nothing
learner-facing reads `ContentItem`, `ContentRevision`, `Category`, `Tag`,
`Skill` or `ContentGeneration`. "Generate" is a built-in template, not a
paid AI call.

## Fix

- **One mechanism.** `bearerAuth` (`apps/server/src/plugins/security.ts`) is
  the only authorization check. Each operation declares its rule in the
  OpenAPI spec: `security: [{ bearerAuth: [ADMIN, CONTENT_EDITOR] }]` for
  Content Studio and `[ADMIN]` for AI administration. An empty list means
  any signed-in user. The glue runs it before the handler, so a refused
  request never reaches one. The handler-level AI check was removed.
- **Ordinary account APIs.** There is no operation that updates a user or a
  role. Registration copies only email, password and display name, and
  `RegisterInput` / `LoginInput` now reject unknown properties. `/auth/me`
  doesn't expose the role.
- **Seed.** `pnpm db:seed` creates `admin@codetrainer.dev` (ADMIN) and
  `editor@codetrainer.dev` (CONTENT_EDITOR) with the password `password123`.
  It now refuses to run with `NODE_ENV=production`.
- **Regression tests** (`apps/server/src/authorization.test.ts`), with the
  matrix derived from the spec:
  - every `/admin` operation must declare roles that exist in `UserRole`;
  - anonymous, expired, forged and suspended requests are refused, and so
    are learners and editors on AI administration, with Content Studio row
    counts unchanged;
  - administrators and editors keep their permitted operations;
  - registration with `role: ADMIN` yields a LEARNER;
  - the list of public operations is an explicit allowlist.

  With the role check disabled, these tests fail.

## Audit evidence (development database; read-only)

- Content items: 432 created on 2026-08-12/13 by the initial import, plus 2
  on 2026-12-11 named `test-admin-item-<timestamp>`. The timestamps match
  the creation times to the millisecond, and the slug pattern comes from an
  earlier version of `apps/server/src/admin.test.ts` (removed in
  `a97878c`). They are test leftovers.
- Categories, tags and skills: all created 2026-08-12 to 2026-08-25. Last
  content update 2026-12-11 (the test items).
- 458 revisions, all published. `createdBy` is never set. No
  `ContentGeneration` rows.
- Accounts: 1 ADMIN and 1 CONTENT_EDITOR (the seed accounts), 29 learners.
- **Limits of this evidence:** there is no administrative audit log, revisions
  don't record who made them, and the server logs method and URL but not
  the account. So no change can be attributed to an account, and deletions
  leave no trace. Nothing in the data suggests misuse, but absence of
  evidence is all the data can show. Any deployed database must be checked
  separately.

## Hardening release (2026-12-13)

### Account provisioning: no default privileged credentials

- `pnpm db:seed` creates only the demo learner. Privileged accounts are
  created only when `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` (and
  `SEED_EDITOR_*`) are set. Passwords need 12+ characters, must not be
  common and must not contain the email name. An existing account keeps its
  password; only its role is set. The seed still refuses
  `NODE_ENV=production`.
- **Provisioning command** for any environment, which never handles
  passwords:
  - `pnpm admin:role list` lists privileged accounts with active sessions
    and flags legacy seed accounts.
  - `pnpm admin:role set <email> <LEARNER|CONTENT_EDITOR|ADMIN> [--revoke-sessions]`
    changes the role of an account that already exists; the person registers
    with their own password first. The change applies on the account's next
    request.

  Every provisioning action writes an audit event (`source: cli`).

### Remediating previously seeded accounts in a deployed environment

Earlier seeds created `admin@codetrainer.dev` (ADMIN) and
`editor@codetrainer.dev` (CONTENT_EDITOR), both with the password
`password123`. Nothing removes or changes them automatically. For each
deployed environment:

1. **Identify.** With that environment's `DATABASE_URL`, run
   `pnpm admin:role list`. Legacy seed accounts are flagged. In SQL:
   `SELECT id, email, role, createdAt FROM User WHERE role <> 'LEARNER';`
2. **Check activity.** Look at their sessions
   (`SELECT createdAt, expiresAt FROM Session WHERE userId = ?`) and, from
   this release on, `/admin/audit` for their actor id. Before this release
   there is no attribution (see "Audit evidence").
3. **Remove the privilege.**
   `pnpm admin:role set admin@codetrainer.dev LEARNER --revoke-sessions`,
   and the same for the editor account. This is recorded in the audit
   trail. Deleting the accounts afterwards is the operator's choice.
4. **Provision real administrators.** Each person registers with their own
   password, then `pnpm admin:role set <their email> ADMIN`.
5. **Record** the outcome (environment, date, accounts changed) in the
   operations log.

**Development database, remediated 2026-12-13.** `pnpm admin:role list`
showed only the two legacy seed accounts as privileged, with no active
sessions. Both were set to LEARNER with `--revoke-sessions`; this deleted
the admin account's 2 expired sessions. Two audit events record the change
(`set-role+revoke-sessions`, succeeded). The development database now has
**no privileged accounts**. To get administrator access: register in the
app with your own email and password, then run
`pnpm admin:role set <your email> ADMIN` and sign in again. No production or
other deployed database was touched; none is defined in this repository.

### Administrative audit trail

- `AdminAuditEvent` rows hold: server-generated request id (also returned
  as `x-request-id`), actor id and role (null when no session identified the
  caller), source (`api` / `cli`), action (the OpenAPI operationId), method,
  resource (path without query string, or `user:<id>`), status code and
  result (`succeeded` / `denied` / `failed`).
- Recorded: every administrative change (POST / PUT / PATCH / DELETE on
  `/admin/*`, whatever the outcome), every refused administrative request,
  and every provisioning command. Successful reads are not recorded. Request
  bodies, query strings, responses and credentials are never stored.
- Append-only: no code path updates or deletes rows (a test scans for it),
  there's no write API, and rows have no foreign key, so they outlive the
  accounts they name. The database itself doesn't prevent `UPDATE` or
  `DELETE` by someone with direct database access. The row is written right
  after the response is sent; a failed write is logged with the request id
  and doesn't affect the response.
- Request ids are generated by the server. A client-supplied `request-id`
  header is ignored, since Fastify 4 would otherwise trust it.
- Read access: `GET /admin/audit` and Admin → Audit log, ADMIN only.

### Role-aware navigation

`/auth/me` returns `capabilities` (`content-studio`, `ai-usage`,
`audit-log`), derived from the role by `apps/server/src/plugins/capabilities.ts`.
The role itself is never returned. A test keeps the capability map and the
OpenAPI role requirements identical.

- Learners and signed-out visitors don't see the Studio link, and an admin
  URL shows "no access" without calling the admin API.
- Content editors see Content Studio.
- Administrators also see AI Usage and the Audit log.

The server still authorizes every request.

## Remaining concerns

1. **Legacy seed accounts** must be remediated in every deployed
   environment that was ever seeded (steps above). The development database
   is done.
2. **Changes before this release** cannot be attributed (no audit trail
   existed).
3. **The audit trail is append-only by application design, not by database
   enforcement.** If tamper resistance against database operators is
   required, ship the rows to external, write-once storage.
4. **Validation runs before authorization** (the glue's order). An anonymous
   request with a malformed body gets 400 rather than 401. No handler runs,
   and the attempt is not audited because it never reaches the
   authorization step.
