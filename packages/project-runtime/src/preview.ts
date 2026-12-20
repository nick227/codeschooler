import { normalizeProjectPath } from './paths'
import { reactLinkerModules } from '@code-trainer/language-react/modules'
import { linkProjectModules, type LinkResult } from './linker'
import type { VirtualFileSystem } from './vfs'

export interface PreviewDocumentOptions {
  htmlPath?: string
  cssPaths?: string[]
  jsEntryPath?: string
  /** Simulated backend: link and connect this server module before the client entry. */
  serverEntryPath?: string
  virtualApi?: boolean
  /** Artificial latency for simulated requests so loading states are visible. */
  latencyMs?: number
  /** When true, omit CSP meta (host iframe supplies CSP via executeDom). */
  omitCsp?: boolean
  capabilitiesNetwork?: false | string[]
  /**
   * Token echoed on `code-trainer:preview-log` messages so the workspace can
   * accept console output only from the preview it created.
   */
  bridgeToken?: string
  /**
   * React (docs/40): the bootstrap script, loaded before the linked script.
   * React's modules are provided to the linker when it is set.
   */
  reactPrelude?: string
}

export interface PreviewBuildResult {
  html: string
  /** Set when JS could not be linked; HTML/CSS still render. */
  linkError?: string
}

const DEFAULT_CSP =
  "default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval'; style-src 'unsafe-inline'; img-src data: blob:; font-src 'none'; media-src 'none'; connect-src 'none'; base-uri 'none'; form-action 'none'; frame-src 'none'; worker-src 'none'; object-src 'none'"

/**
 * Assemble an interactive HTML document from the VFS.
 * JS is linked into one classic script so preview behavior matches Judgment hosts.
 */
export function buildPreviewDocument(vfs: VirtualFileSystem, options: PreviewDocumentOptions = {}): string {
  return buildPreview(vfs, options).html
}

export function buildPreview(vfs: VirtualFileSystem, options: PreviewDocumentOptions = {}): PreviewBuildResult {
  const htmlPath = normalizeProjectPath(options.htmlPath ?? '/index.html')
  const cssPaths = (options.cssPaths ?? ['/styles.css']).map(normalizeProjectPath)
  const jsEntryPath = normalizeProjectPath(options.jsEntryPath ?? '/js/main.js')

  const html = vfs.has(htmlPath) ? vfs.readFile(htmlPath) : '<div id="app"></div>'
  const styles = cssPaths
    .filter((path) => vfs.has(path))
    .map((path) => `/* ${path} */\n${vfs.readFile(path)}`)
    .join('\n')

  let linked: LinkResult | null = null
  let linkError: string | undefined
  try {
    linked = linkProjectModules(vfs, jsEntryPath, {
      virtualApi: options.virtualApi === true,
      serverEntry: options.serverEntryPath,
      connectOptions: { latencyMs: options.latencyMs ?? 0 },
      exposeEntryExports: false,
      ...(options.reactPrelude ? { builtins: reactLinkerModules() } : {}),
    })
  } catch (error) {
    linkError = error instanceof Error ? error.message : String(error)
  }

  const body = extractBody(html)
  const title = extractTitle(html) ?? 'Project Preview'
  const csp = options.omitCsp
    ? ''
    : `<meta http-equiv="Content-Security-Policy" content="${cspFor(options.capabilitiesNetwork)}">`
  const bridge = bridgeScript(options.bridgeToken ?? '', linkError)

  const head = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
${csp}
<title>${escapeHtml(title)}</title>
<style>
html, body { margin: 0; min-height: 100%; font-family: "Atkinson Hyperlegible", "Segoe UI", sans-serif; background: #f7f8f4; color: #1d2429; }
${escapeStyle(styles)}
</style>
<script>
${bridge}
</script>
</head>
<body>
${body}
${options.reactPrelude ? `<script>\n${escapeScript(options.reactPrelude)}\n</script>\n` : ''}<script>
`
  const script = linked ? escapeScript(linked.source) : ''
  const scriptStartLine = countLines(head) // first line of linked source in the document
  const mapScript = linked
    ? `<script>window.__ctLineMap = ${safeJson({ start: scriptStartLine, map: linked.lineMap })};</script>\n`
    : ''
  return {
    html: `${head}${script}
</script>
${mapScript}</body>
</html>`,
    linkError,
  }
}

function bridgeScript(token: string, linkError: string | undefined): string {
  return `(function () {
  'use strict';
  var token = ${safeJson(token)};
  function format(value) {
    if (typeof value === 'string') return value;
    if (value instanceof Error) return value.name + ': ' + value.message;
    try { var json = JSON.stringify(value); return json === undefined ? String(value) : json; } catch (error) { return String(value); }
  }
  function send(level, text) {
    try { parent.postMessage({ type: 'code-trainer:preview-log', token: token, level: level, text: String(text).slice(0, 4000) }, '*'); } catch (error) {}
  }
  ['log', 'info', 'warn', 'error'].forEach(function (method) {
    var original = console[method];
    console[method] = function () {
      var args = Array.prototype.slice.call(arguments);
      send(method, args.map(format).join(' '));
      if (original) try { original.apply(console, args); } catch (error) {}
    };
  });
  function locate(line) {
    var info = window.__ctLineMap;
    if (!info || !line) return '';
    var out = line - info.start + 1;
    for (var i = 0; i < info.map.length; i += 1) {
      var entry = info.map[i];
      if (out >= entry.startLine && out < entry.startLine + entry.lineCount) return ' — ' + entry.path + ':' + (out - entry.startLine + 1);
    }
    return '';
  }
  window.addEventListener('error', function (event) {
    send('error', (event.message || 'Error') + locate(event.lineno));
  });
  window.addEventListener('unhandledrejection', function (event) {
    var reason = event.reason;
    send('error', 'Unhandled promise rejection: ' + (reason && reason.message ? reason.message : format(reason)));
  });
  var memory = Object.create(null);
  var storage = {
    get length() { return Object.keys(memory).length; },
    key: function (index) { return Object.keys(memory)[index] || null; },
    getItem: function (key) { key = String(key); return key in memory ? memory[key] : null; },
    setItem: function (key, value) { memory[String(key)] = String(value); },
    removeItem: function (key) { delete memory[String(key)]; },
    clear: function () { memory = Object.create(null); }
  };
  try { Object.defineProperty(window, 'localStorage', { value: storage, configurable: true }); } catch (error) {}
  try { Object.defineProperty(window, 'sessionStorage', { value: storage, configurable: true }); } catch (error) {}
  ${linkError ? `send('error', ${safeJson(`Could not load your JavaScript: ${linkError}`)});` : ''}
})();`
}

function cspFor(network: PreviewDocumentOptions['capabilitiesNetwork']): string {
  if (Array.isArray(network) && network.length > 0) {
    return DEFAULT_CSP.replace("connect-src 'none'", `connect-src ${network.join(' ')}`)
  }
  return DEFAULT_CSP
}

function countLines(text: string): number {
  let lines = 1
  for (const char of text) if (char === '\n') lines += 1
  return lines
}

function extractBody(html: string): string {
  const match = html.match(/<body[^>]*>([\s\S]*)<\/body>/i)
  if (match?.[1]) return stripScripts(match[1].trim())
  // Allow fragment HTML without a full document shell.
  if (!/<html/i.test(html)) return stripScripts(html.trim())
  return '<div id="app"></div>'
}

/** Learner <script> tags are not executed: JS runs only through the linked entry module. */
function stripScripts(html: string): string {
  return html.replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi, '<!-- script tags are ignored: use the JavaScript entry module -->')
}

function extractTitle(html: string): string | null {
  const match = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)
  return match?.[1]?.trim() ?? null
}

function escapeHtml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

/** Prevent learner text from closing the surrounding element early. */
function escapeScript(source: string): string {
  return source.replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--')
}

function escapeStyle(source: string): string {
  return source.replace(/<\/(style)/gi, '<\\/$1')
}

function safeJson(value: unknown): string {
  return JSON.stringify(value).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026')
}
