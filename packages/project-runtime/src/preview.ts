import { normalizeProjectPath } from './paths'
import { linkProjectModules } from './linker'
import type { VirtualFileSystem } from './vfs'

export interface PreviewDocumentOptions {
  htmlPath?: string
  cssPaths?: string[]
  jsEntryPath?: string
  /** When true, omit CSP meta (host iframe supplies CSP via executeDom). */
  omitCsp?: boolean
  capabilitiesNetwork?: false | string[]
}

const DEFAULT_CSP =
  "default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval'; style-src 'unsafe-inline'; img-src data: blob:; connect-src 'none'; base-uri 'none'; form-action 'none'; frame-src 'none'; worker-src 'none'; object-src 'none'"

/**
 * Assemble an interactive HTML document from the VFS.
 * JS is linked into one classic script so preview behavior matches Judgment hosts.
 */
export function buildPreviewDocument(vfs: VirtualFileSystem, options: PreviewDocumentOptions = {}): string {
  const htmlPath = normalizeProjectPath(options.htmlPath ?? '/index.html')
  const cssPaths = (options.cssPaths ?? ['/styles.css']).map(normalizeProjectPath)
  const jsEntryPath = normalizeProjectPath(options.jsEntryPath ?? '/js/main.js')

  const html = vfs.readFile(htmlPath)
  const styles = cssPaths
    .filter((path) => {
      try {
        vfs.readFile(path)
        return true
      } catch {
        return false
      }
    })
    .map((path) => vfs.readFile(path))
    .join('\n')

  let script = ''
  try {
    script = linkProjectModules(vfs, jsEntryPath).source
  } catch {
    // Preview still renders HTML/CSS when JS entry is incomplete mid-edit.
    script = 'console.warn("Project modules could not be linked yet.");'
  }

  const body = extractBody(html)
  const title = extractTitle(html) ?? 'Project Preview'
  const csp = options.omitCsp
    ? ''
    : `<meta http-equiv="Content-Security-Policy" content="${cspFor(options.capabilitiesNetwork)}">`

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
${csp}
<title>${escapeHtml(title)}</title>
<style>
html, body { margin: 0; min-height: 100%; font-family: "Atkinson Hyperlegible", "Segoe UI", sans-serif; background: #f7f8f4; color: #1d2429; }
${styles}
</style>
</head>
<body>
${body}
<script>
${script}
</script>
</body>
</html>`
}

function cspFor(network: PreviewDocumentOptions['capabilitiesNetwork']): string {
  if (Array.isArray(network) && network.length > 0) {
    return DEFAULT_CSP.replace("connect-src 'none'", `connect-src ${network.join(' ')}`)
  }
  return DEFAULT_CSP
}

function extractBody(html: string): string {
  const match = html.match(/<body[^>]*>([\s\S]*)<\/body>/i)
  if (match?.[1]) return match[1].trim()
  // Allow fragment HTML without a full document shell.
  if (!/<html/i.test(html)) return html.trim()
  return '<div id="preview-root"></div>'
}

function extractTitle(html: string): string | null {
  const match = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)
  return match?.[1]?.trim() ?? null
}

function escapeHtml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}
