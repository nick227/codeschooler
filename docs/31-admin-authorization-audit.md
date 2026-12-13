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

## Remaining concerns

1. **No audit trail** for administrative writes. Recommended: an append-only
   record of who did which admin operation and when.
2. **Seed accounts with a known password** exist in the development database.
   Any deployed database that was ever seeded should have them removed or
   their passwords rotated.
3. **The Studio link is visible to every user.** The server now refuses
   learners, but the page then shows errors. Hiding the link needs the role
   in `/auth/me`, a small UI change left for a decision.
4. **Validation runs before authorization** (the glue's order). An anonymous
   request with a malformed body gets 400 rather than 401. No handler runs
   and no data is revealed beyond the published OpenAPI schema.
