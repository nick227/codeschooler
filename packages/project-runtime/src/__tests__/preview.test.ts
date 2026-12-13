import { describe, expect, it } from 'vitest'
import { buildPreview, buildPreviewDocument } from '../preview'
import { VirtualFileSystem } from '../vfs'

const files = [
  { path: '/index.html', content: '<!doctype html><html><head><title>Counter</title></head><body><main id="app"><script>alert(1)</script></main></body></html>' },
  { path: '/styles.css', content: '#app { color: red; }' },
  { path: '/js/state.js', content: 'export const start = 1;\n' },
  { path: '/js/main.js', content: "import { start } from './state.js';\nconsole.log(start);\n" },
]

describe('buildPreviewDocument', () => {
  it('assembles HTML, CSS, a console bridge and linked JS under a default-deny CSP', () => {
    const doc = buildPreviewDocument(new VirtualFileSystem(files), { bridgeToken: 'tok' })
    expect(doc).toContain('<title>Counter</title>')
    expect(doc).toContain('#app { color: red; }')
    expect(doc).toContain('__ct_require')
    expect(doc).toContain("connect-src 'none'")
    expect(doc).toContain("form-action 'none'")
    expect(doc).toContain('code-trainer:preview-log')
    expect(doc).toContain('"tok"')
    expect(doc).not.toContain('alert(1)')
    expect(doc).toContain('__ctLineMap')
  })

  it('still renders HTML and reports link errors when JS cannot be linked', () => {
    const vfs = new VirtualFileSystem([...files.slice(0, 2), { path: '/js/main.js', content: "import { nope } from './missing.js';" }])
    const result = buildPreview(vfs)
    expect(result.linkError).toMatch(/Cannot resolve module \/js\/missing.js/)
    expect(result.html).toContain('Could not load your JavaScript')
    expect(result.html).toContain('<main id="app">')
  })

  it('maps preview error lines back to learner files', () => {
    const result = buildPreview(new VirtualFileSystem(files))
    const mapMatch = result.html.match(/window.__ctLineMap = (\{.*\});/)
    expect(mapMatch).toBeTruthy()
    const info = JSON.parse(mapMatch![1]!) as { start: number; map: Array<{ path: string; startLine: number }> }
    const lines = result.html.split('\n')
    const main = info.map.find((entry) => entry.path === '/js/main.js')!
    // Document line of /js/main.js line 2 (`console.log(start);`).
    const documentLine = info.start + main.startLine - 1 + 1
    expect(lines[documentLine - 1]).toContain('console.log(start);')
  })
})
