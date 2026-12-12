# Split assessment into Execution, Judgment, and Submission

Browser feedback and server authority must share one meaning of “did the learner satisfy the Checks,” without merging isolated runtimes or changing the Submit request lifecycle.

We deepen `packages/evaluators` as the single **Judgment** module. **Execution** stays host-specific (Worker, opaque DOM iframe, QuickJS with optional DOM prelude). **Submission** stays server Progress accounting behind the existing attempt endpoint. Workspace UI keeps the three existing actions (Run / Submit / Next); internal names do not add buttons.

## Considered Options

- **New package for Judgment** — rejected; evaluators already own check evaluation and browser Check.
- **Move browser Execution onto the server for parity** — rejected; violates local-run and no-extra-request constraints.
- **Trust client Judgment for XP** — rejected; Submission remains server-authoritative.

## Consequences

MR01 characterized browser/server Judgment drift. MR02 deepens `packages/evaluators` as shared Judgment and removes the QuickJS private probe/evaluate fork; Submission accounting and public API shapes stay unchanged. MR03 shares one minimal-DOM factory in `packages/language-javascript` for QuickJS prelude and Vitest host install; the opaque iframe remains the real-DOM Run adapter. MR08 consolidates Worker/QuickJS wrap policy in `sandboxWrap.ts` (async vs sync + nonce locals); the opaque DOM iframe remains a separate capability/CSP adapter.
