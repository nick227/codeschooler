# Freeze the learner-safe Challenge public contract

`noAdditional: true` strips undeclared OpenAPI fields, and Challenge secret stripping lived only in ContentService while quiz already owned a public projection. That drift blocked DOM **Runtime** and evidence on the wire.

The public **Learner-safe Challenge** allowlist is frozen to: `id`, `revision`, `language`, `title`, `instruction`, `starterCode`, `skills`, `level?`, `difficultyScore?`, `tags?`, `guidance`, `checks`, `reward`, `requiresRun`, `runtime`, `evidence?`. Hints and authoring fixtures never ship. New public fields require explicit approval; OpenAPI and the SDK must declare them before the frontend may depend on them.

Ownership lives in `packages/learning-engine` (`toLearnerSafeChallenge` / `getChallengePublic`). ContentService is only an HTTP 404 adapter over that projection. OpenAPI `Challenge` / `ModeCatalogItem` / `PublicQuizSet` must declare every public field (`apps/server/src/openapiAlignment.ts`); the workspace consumes the generated SDK Challenge type instead of a hand-maintained duplicate.

## Considered Options

- **Keep omit-only projection in ContentService** — rejected; secrets and completeness had no single owner.
- **`additionalProperties: true` on Challenge** — rejected; would risk leaking private fields if a handler forgets to strip them.
