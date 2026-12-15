import { describe, expect, it } from 'vitest'
import type { Challenge } from '@code-trainer/content-schema'
import { resolveProjectEvaluationSource, type ProjectRuntimeDefinition } from '@code-trainer/project-runtime'
import { AuthoritativeEvaluationService } from './AuthoritativeEvaluationService'

function timerChallenge(): Challenge {
  // Only the fields the evaluator reads; hints and authoring are irrelevant here.
  return ({
    id: 'timer-parity-test',
    revision: 1,
    language: 'javascript',
    title: 'Timer parity test',
    instruction: 'Test deterministic timers.',
    starterCode: '',
    skills: ['javascript.async'],
    guidance: 'guided',
    checks: [
      {
        label: 'debounce-works',
        type: 'functionReturns',
        name: '__debounceResult',
        args: [],
        value: { count: 1, last: 'search-c' },
      },
      {
        label: 'bounded-timers',
        type: 'functionReturns',
        name: '__intervalBounded',
        args: [],
        value: true,
      },
    ],
    reward: { xp: 10 },
    requiresRun: false,
    runtime: {
      environment: 'dom',
      timeoutMs: 2000,
      maxOutputBytes: 16384,
      capabilities: { network: false, storage: false, timers: true, dom: true },
    },
  }) as unknown as Challenge
}

describe('Deterministic timers in QuickJS authority', () => {
  it('advances debounced timers and enforces bounded timer steps', async () => {
    const definition: ProjectRuntimeDefinition = {
      projectId: 'timer-test',
      entry: { html: '/index.html', js: '/js/main.js', css: ['/styles.css'] },
      capabilities: { virtualApi: false, storage: false, timers: true, network: false },
      checkFiles: [
        {
          path: '/__checks__/m1.js',
          content: `
            import { advance, activeCount } from 'virtual:timers';
            import { debounce } from '/js/main.js';
            globalThis.__debounceResult = () => {
              const calls = [];
              const fn = debounce((v) => calls.push(v), 200);
              fn('search-a');
              advance(100);
              fn('search-b');
              advance(100);
              fn('search-c');
              advance(199);
              if (calls.length !== 0) return { count: calls.length, last: 'too-early' };
              advance(1);
              return { count: calls.length, last: calls[0] };
            };
            globalThis.__intervalBounded = () => {
              const id = setInterval(() => {}, 1);
              let threw = false;
              try {
                advance(20000);
              } catch (err) {
                threw = String(err.message).includes('limit exceeded');
              } finally {
                clearInterval(id);
              }
              return threw && activeCount() === 0;
            };
          `,
        },
      ],
    }

    const linked = resolveProjectEvaluationSource(definition, '/__checks__/m1.js', [
      { path: '/index.html', content: '<div id="app"></div>' },
      { path: '/styles.css', content: '' },
      {
        path: '/js/main.js',
        content: `
          export function debounce(fn, ms) {
            let timer;
            return (...args) => {
              clearTimeout(timer);
              timer = setTimeout(() => fn(...args), ms);
            };
          }
        `,
      },
    ])

    const service = new AuthoritativeEvaluationService()
    const result = await service.check(linked.source, timerChallenge())
    expect(result.execution.success).toBe(true)
    expect(result.outcomes.filter((o) => !o.passed)).toEqual([])
    expect(result.checksPassed).toBe(true)
  })
})
