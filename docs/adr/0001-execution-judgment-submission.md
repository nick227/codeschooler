# Split assessment into Execution, Judgment, and Submission

Browser feedback and server authority must share one meaning of “did the learner satisfy the Checks,” without merging isolated runtimes or changing the Submit request lifecycle.

We deepen `packages/evaluators` as the single **Judgment** module. **Execution** stays host-specific (Worker, opaque DOM iframe, QuickJS with optional DOM prelude). **Submission** stays server Progress accounting behind the existing attempt endpoint. Workspace UI keeps the three existing actions (Run / Submit / Next); internal names do not add buttons.

## Considered Options

- **New package for Judgment** — rejected; evaluators already own check evaluation and browser Check.
- **Move browser Execution onto the server for parity** — rejected; violates local-run and no-extra-request constraints.
- **Trust client Judgment for XP** — rejected; Submission remains server-authoritative.

## Consequences

Consolidation follow-through:

- **MR01–02** — characterize then unify Judgment in `packages/evaluators`; Submission accounting and public API shapes stay unchanged.
- **MR03** — one minimal-DOM factory for QuickJS prelude and Vitest host install; opaque iframe remains the real-DOM Run adapter.
- **MR04–05** — learner-safe Challenge projection in learning-engine; OpenAPI/SDK alignment (see ADR 0002).
- **MR06** — one pedagogical findings evaluator for `content:gate` and batch scoring.
- **MR07** — client **Attempt lifecycle** module owns Submit eligibility and completion orchestration; server ProgressService keeps the ledger.
- **MR08** — Worker/QuickJS wrap policy in `sandboxWrap.ts` (async vs sync + nonce locals); DOM iframe stays a capability/CSP adapter.
- **MR09** — `pnpm test:architecture` runs the consolidation regression harness.

Domain vocabulary: [`GLOSSARY.md`](../../GLOSSARY.md).
