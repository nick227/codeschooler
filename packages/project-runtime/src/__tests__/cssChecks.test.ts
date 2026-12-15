import { describe, expect, it } from 'vitest'
import {
  hasDeclaration,
  parseStylesheet,
  resolveProjectEvaluationSource,
  rulesMatching,
  usesVar,
  type ProjectRuntimeDefinition,
} from '../index'

const SAMPLE_CSS = `
/* Design tokens */
:root {
  --space-md: 1.5rem;
  --color-bg: #0f172a;
  --parallax-speed: 0.4;
}

.parallax-stage {
  position: sticky;
  top: 0;
  overflow: hidden;
  padding: var(--space-md);
  background: var(--color-bg);
}

.parallax-layer--back {
  transform: translate3d(0, calc(var(--scroll-y, 0px) * var(--parallax-speed)), 0);
  z-index: 1;
}

@media (prefers-reduced-motion: reduce) {
  .parallax-layer--back,
  .parallax-layer--front {
    transform: none;
    transition: none;
  }
}
`

describe('CSS evaluation helpers (virtual:css)', () => {
  it('parses custom properties, rules, and media queries without enforcing exact formatting', () => {
    const parsed = parseStylesheet(SAMPLE_CSS)
    expect(parsed.tokens['--space-md']).toBe('1.5rem')
    expect(parsed.tokens['--color-bg']).toBe('#0f172a')

    const stage = rulesMatching(parsed, /\.parallax-stage/)
    expect(hasDeclaration(stage, 'position', 'sticky')).toBe(true)
    expect(usesVar(stage, 'padding', '--space-')).toBe(true)

    const back = rulesMatching(parsed, /layer--back/, { media: null })
    expect(hasDeclaration(back, 'transform', /translate/)).toBe(true)
    expect(usesVar(back, 'transform', '--scroll-y')).toBe(true)

    const reducedMotion = rulesMatching(parsed, /layer/, { media: /prefers-reduced-motion/i })
    expect(hasDeclaration(reducedMotion, 'transform', 'none')).toBe(true)
  })

  it('links virtual:css and virtual:project into check bundles', () => {
    const definition: ProjectRuntimeDefinition = {
      projectId: 'css-test',
      entry: { html: '/index.html', js: '/js/main.js', css: ['/styles.css'] },
      capabilities: { virtualApi: false, storage: false, timers: false, network: false },
      checkFiles: [
        {
          path: '/__checks__/m1.js',
          content: `
            import { readFile } from 'virtual:project';
            import { parseStylesheet, rulesMatching, hasDeclaration } from 'virtual:css';
            const parsed = parseStylesheet(readFile('/styles.css'));
            export const hasSticky = hasDeclaration(rulesMatching(parsed, /\\.parallax-stage/), 'position', 'sticky');
          `,
        },
      ],
    }

    const linked = resolveProjectEvaluationSource(definition, '/__checks__/m1.js', [
      { path: '/index.html', content: '<div class="parallax-stage"></div>' },
      { path: '/styles.css', content: SAMPLE_CSS },
      { path: '/js/main.js', content: '' },
    ])
    expect(linked.source).toContain('parseStylesheet')
    expect(linked.source).toContain('hasSticky')
  })
})
