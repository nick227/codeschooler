import { describe, expect, it } from 'vitest'
import { buildPreview } from '../preview'
import { VirtualFileSystem } from '../vfs'

describe('React preview', () => {
  const files = [
    { path: '/index.html', content: '<div id="root"></div>' },
    { path: '/src/main.js', content: "import { createRoot } from 'react-dom/client'\nimport { jsx } from 'react/jsx-runtime'\ncreateRoot(document.getElementById('root')).render(jsx('p', { children: 'Hi' }))\n" },
  ]

  it('loads React before the app script and links its modules', () => {
    const built = buildPreview(new VirtualFileSystem(files), { jsEntryPath: '/src/main.js', reactPrelude: 'window.__reactLoaded = true // </script> inside' })
    expect(built.linkError).toBeUndefined()
    const react = built.html.indexOf('window.__reactLoaded')
    const app = built.html.indexOf("render(")
    expect(react).toBeGreaterThan(0)
    expect(app).toBeGreaterThan(react)
    expect(built.html).not.toContain('// </script> inside')
  })

  it('rejects React imports when the project does not use React', () => {
    const built = buildPreview(new VirtualFileSystem(files), { jsEntryPath: '/src/main.js' })
    expect(built.linkError).toContain('External dependency "react-dom/client" is disabled')
  })
})
