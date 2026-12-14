# Stylesheet architecture

`../index.css` is the single CSS entry point. Keep imports ordered: tokens, document defaults, shared primitives, then feature styles. Feature styles include their own responsive rules. Do not import a second copy from a component.

## Ownership

- `tokens.css`: shared colors, font roles, type sizes, spacing, radii, shadows, motion, and application width settings.
- `base.css`: element defaults, focus visibility, and reduced motion.
- `code.css`: static code blocks, inline code chips and code references (`components/code`), coloured with the editor palette tokens.
- `primitives.css`: reusable inners (`ui-stack`, `ui-cluster`, `ui-field`, `ui-trace`, `sr-only`) and shared button treatments.
- `shell.css`: application frame, navigation, and shared page frames.
- `catalog.css`: the four learning catalogs, including selection, item states, and independent page progress.
- `workspace.css`, `diagnostics.css`, `teaching.css`: activity layout/editor, diagnostics, and instruction panels respectively.
- `question.css`: selection questions (`components/questions`) shared by Knowledge and Interview.
- `knowledge.css`: the Knowledge catalog body (`.kc-*`: lessons by topic, quiet reading and question state, resume band), Knowledge lesson pages (a textbook spread: contents rail, prose at a reading measure with key terms in the margin, figures that break out across both), their figures, and the question card shared with quiz sets. It gives `question.css` options more room inside `.kq` only, so Interview keeps its density. Figure colours use the `--tone-*` tokens, one meaning each.
- `home.css`, `auth.css`, `profile.css`, `studio.css`, `quiz.css`, `completion.css`, `feedback.css`: their named features.

Studio owns its `studio-*` selectors. It must not depend on the learning catalog's navigation or row styles.

## Composition

Keep semantic classes for identity and feature-specific behavior. Compose a generic inner when the layout is shared:

```tsx
<div className="admin-form-group ui-stack">
  <label className="admin-form-label">Title</label>
  <input className="ui-field" />
</div>
```

`ui-stack` owns flex column layout; `admin-form-group` owns its gap. `ui-cluster` owns a flex row with centered alignment; the semantic class owns wrapping, spacing, or distribution. Avoid a second declaration of the primitive's properties unless it is an intentional responsive change.

Use `catalog-items` for both Learn and mode activity lists. `item-copy`, `item-title`, and `item-status` describe inner roles without tying them to exercises or projects. State classes describe behavior; visual rules remain scoped to their owning feature.

## Tokens

- Reuse tokens for recurring design decisions. Numeric spacing/type names preserve the existing scale (`--space-16`, `--text-14`); semantic color and shadow names describe their use.
- Keep `--screen-width` and `--screen-max-width` as the application width controls. Do not introduce nested page maximum widths for catalogs.
- Component variables such as `--catalog-gap` may alias global tokens. Keep dynamic data (progress percentages, editor heights) local.
- `--font-body` preserves the system fallback used by document/catalog text; `--font-ui` preserves the existing control fallback. `--font-display` and `--font-code` retain their distinct roles.
- Do not turn every one-off dimension into a global token. Media-query thresholds remain literal because native CSS custom properties cannot be used as media-query conditions.

## Verification

Run web unit tests, type checking/build, and browser tests after changing shared rules. Check desktop and mobile views, selection/status colors, focus, and category switching. Compare catalog screenshots for geometry changes. Do not retain tests that depend on local `/tmp` baselines.
