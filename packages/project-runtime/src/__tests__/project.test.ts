import { describe, expect, it } from 'vitest'
import { assertLearnerFiles, overlayProjectFiles, resolveProjectEvaluationSource, type ProjectRuntimeDefinition } from '../project'

const definition: ProjectRuntimeDefinition = {
  projectId: 'demo',
  entry: { html: '/index.html', js: '/js/main.js', css: ['/styles.css'] },
  capabilities: { virtualApi: false, storage: false, timers: false, network: false },
  checkFiles: [{ path: '/__checks__/m1.js', content: "import { add } from '../js/math.js';\nexport function checkAdd() { return add(2, 3); }\n" }],
}

describe('project evaluation', () => {
  it('links learner files with authored checks and exposes only check exports', () => {
    const linked = resolveProjectEvaluationSource(definition, '/__checks__/m1.js', [
      { path: '/js/math.js', content: 'export function add(a, b) { return a + b }\nglobalThis.checkAdd = () => 999;\n' },
    ])
    expect(new Function(`${linked.source}; return checkAdd();`)()).toBe(5)
  })

  it('rejects learner files in reserved folders and traversal paths', () => {
    expect(() => assertLearnerFiles([{ path: '/__checks__/m1.js', content: 'export function checkAdd() { return 5 }' }])).toThrow(/reserved/)
    expect(() => assertLearnerFiles([{ path: '/js/../../etc', content: '' }])).toThrow(/traversal/)
    expect(() => assertLearnerFiles([{ path: '/a.js', content: 'x'.repeat(40_000) }])).toThrow(/exceeds/)
  })

  it('overlays cumulative trees with later files winning', () => {
    const out = overlayProjectFiles([{ path: '/a.js', content: '1' }, { path: '/b.js', content: '1' }], [{ path: '/a.js', content: '2' }], [{ path: '/c.js', content: '3' }])
    expect(out).toEqual([{ path: '/a.js', content: '2' }, { path: '/b.js', content: '1' }, { path: '/c.js', content: '3' }])
  })
})
