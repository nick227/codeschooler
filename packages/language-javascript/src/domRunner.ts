import { DEFAULT_RUNTIME_MANIFEST, type ExecutionOptions, type ExecutionResult, type RuntimeCapabilities } from './types'
import { clampTimeout, normalizeCapabilities } from './runner'
import { buildInlineSnapshotHelpers, SNAPSHOT_LIMITS } from './snapshot'

export const DOM_SANDBOX_FLAGS = 'allow-scripts allow-forms'

const activeFrames = new Set<HTMLIFrameElement>()

function cspFor(capabilities: RuntimeCapabilities): string {
  const connect = Array.isArray(capabilities.network) && capabilities.network.length
    ? `connect-src ${capabilities.network.join(' ')}`
    : "connect-src 'none'"
  // Scripts are inline because srcdoc is an opaque document. Everything not
  // explicitly needed by a learning preview is disabled.
  // unsafe-eval is limited to this credentialless opaque document and is
  // required to turn arbitrary learner text into a catchable program. It does
  // not permit loading any external script.
  return `default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval'; style-src 'unsafe-inline'; img-src data: blob:; font-src 'none'; media-src 'none'; object-src 'none'; frame-src 'none'; worker-src 'none'; ${connect}; base-uri 'none'; form-action 'none'`
}

function safeJson(value: unknown): string {
  return JSON.stringify(value).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026')
}

/**
 * Opaque-origin DOM Execution adapter. Capability lockdown + CSP stay here;
 * Worker/QuickJS share sandboxWrap.ts for log/probe/truncation policy.
 */
export function buildDomSandboxDocument(
  source: string,
  capabilities: RuntimeCapabilities,
  maxOutputBytes: number,
  token: string,
  probes: string[] = [],
): string {
  const csp = cspFor(capabilities)
  const config = safeJson({ token, source, maxOutputBytes, timers: capabilities.timers, storage: capabilities.storage, network: capabilities.network, probes })
  const maxErr = SNAPSHOT_LIMITS.maxErrorLength
  return `<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${csp}"><div id="preview-root"></div><script>
  (() => {
    'use strict';
    const config = ${config};
    ${buildInlineSnapshotHelpers('__ct_')}
    const learnerSink = { logs: [], bytes: 0, truncated: false, maxBytes: config.maxOutputBytes };
    const discardedSink = { logs: [], bytes: 0, truncated: true, maxBytes: 0 };
    let activeSink = learnerSink;
    const send = result => parent.postMessage({ type: 'code-trainer:dom-result', token: config.token, result }, '*');
    const format = value => { try { return typeof value === 'string' ? value : JSON.stringify(value); } catch { return String(value); } };
    const record = (...args) => {
      const sink = activeSink;
      if (sink.truncated) return;
      const line = args.map(format).join(' ');
      const bytes = new TextEncoder().encode(line + '\\n').length;
      if (sink.bytes + bytes > sink.maxBytes) { sink.truncated = true; return; }
      sink.bytes += bytes; sink.logs.push(line);
    };
    const toJsonSafe = v => {
      if (typeof v === 'function') return '[Function]';
      if (typeof v === 'undefined') return undefined;
      try { return JSON.parse(JSON.stringify(v)); } catch { return String(v); }
    };
    const formatError = (err, includeName) => {
      if (err && typeof err === 'object') {
        const name = err.name ? String(err.name) : '';
        const msg = err.message !== undefined ? String(err.message) : String(err);
        const full = includeName && name && !msg.startsWith(name) ? (msg ? name + ': ' + msg : name) : msg;
        return __ct_truncateText(full || name || 'Error', ${maxErr});
      }
      return __ct_truncateText(String(err), ${maxErr});
    };
    console.log = record; console.warn = record; console.error = record; console.info = record;
    const hostFetch = window.fetch.bind(window);
    if (Array.isArray(config.network)) {
      const restrictedFetch = (input, init = {}) => {
        const url = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url);
        if (!config.network.includes(url.origin)) return Promise.reject(new TypeError('Network access to ' + url.origin + ' is not allowed.'));
        return hostFetch(input, { ...init, credentials: 'omit' });
      };
      Object.defineProperty(window, 'fetch', { value: restrictedFetch, writable: false, configurable: false });
    } else {
      Object.defineProperty(window, 'fetch', { value: undefined, writable: false, configurable: false });
    }
    for (const capability of ['XMLHttpRequest', 'WebSocket', 'EventSource', 'Worker', 'SharedWorker', 'indexedDB', 'caches']) {
      try { Object.defineProperty(window, capability, { value: undefined, writable: false, configurable: false }); } catch {}
    }
    if (!config.timers) {
      Object.defineProperties(window, { setTimeout: { value: undefined }, setInterval: { value: undefined }, requestAnimationFrame: { value: undefined } });
    }
    const memory = new Map();
    const isolatedStorage = { get length(){ return memory.size }, key:i=>[...memory.keys()][i] ?? null, getItem:k=>memory.get(String(k)) ?? null, setItem:(k,v)=>memory.set(String(k),String(v)), removeItem:k=>memory.delete(String(k)), clear:()=>memory.clear() };
    try { Object.defineProperty(window, 'localStorage', { value: config.storage === 'local' ? isolatedStorage : undefined }); } catch {}
    try { Object.defineProperty(window, 'sessionStorage', { value: undefined }); } catch {}
    Promise.resolve().then(async () => {
      try {
        (0, eval)(config.source);
        const learnerLogs = learnerSink.logs.slice();
        const learnerTruncated = learnerSink.truncated;
        activeSink = discardedSink;
        const probes = {};
        const probeLimit = Math.min(4096, config.maxOutputBytes);
        for (const expr of config.probes || []) {
          const probeSink = { logs: [], bytes: 0, truncated: false, maxBytes: probeLimit };
          activeSink = probeSink;
          try {
            let value = (0, eval)(expr);
            if (value && typeof value.then === 'function') value = await value;
            const res = { ok: true, value: toJsonSafe(value), snapshot: __ct_snapshotValue(value) };
            if (probeSink.logs.length > 0) res.logs = probeSink.logs.slice();
            if (probeSink.truncated) res.logsTruncated = true;
            probes[expr] = res;
          } catch (error) {
            const res = { ok: false, error: formatError(error, false) };
            if (error && typeof error === 'object' && error.name) res.errorName = String(error.name);
            if (probeSink.logs.length > 0) res.logs = probeSink.logs.slice();
            if (probeSink.truncated) res.logsTruncated = true;
            probes[expr] = res;
          } finally {
            activeSink = discardedSink;
          }
        }
        send({ success: true, logs: learnerLogs, probes, durationMs: 0, outputTruncated: learnerTruncated });
      } catch (error) {
        activeSink = discardedSink;
        const raw = formatError(error, true);
        const message = formatError(error, false);
        send({ success: false, error: { message, raw }, logs: learnerSink.logs, probes: {}, durationMs: 0, outputTruncated: learnerSink.truncated });
      }
    });
  })();
  </script>`
}

/** Execute browser/DOM code in a disposable opaque-origin iframe. */
export function executeDom(source: string, options: ExecutionOptions = {}): Promise<ExecutionResult> {
  if (typeof document === 'undefined') return Promise.resolve({ success: false, error: { message: 'A browser preview is not available here.', raw: 'document unavailable' }, logs: [], probes: {}, durationMs: 0 })
  const timeoutMs = clampTimeout(options.timeoutMs)
  const capabilities = normalizeCapabilities({ ...options.capabilities, dom: true })
  const maxOutputBytes = Math.min(1024 * 1024, Math.max(256, options.maxOutputBytes ?? DEFAULT_RUNTIME_MANIFEST.maxOutputBytes))
  const probes = options.probes ?? []
  const frame = document.createElement('iframe')
  const token = crypto.randomUUID()
  // Keep the iframe rendered off-screen instead of hidden (display:none) so Gecko dispatches form submit events.
  frame.setAttribute('aria-hidden', 'true')
  frame.tabIndex = -1
  frame.style.cssText = 'position:fixed;width:0;height:0;border:0;opacity:0;pointer-events:none;left:-9999px;'
  frame.title = 'Isolated code preview runtime'
  // allow-forms lets submit events fire in DOM checks while CSP form-action 'none' blocks navigation.
  frame.setAttribute('sandbox', DOM_SANDBOX_FLAGS)
  frame.setAttribute('referrerpolicy', 'no-referrer')
  activeFrames.add(frame)

  return new Promise((resolve) => {
    const started = performance.now()
    let settled = false
    const finish = (result: ExecutionResult) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      window.removeEventListener('message', onMessage)
      frame.srcdoc = ''
      frame.remove()
      activeFrames.delete(frame)
      resolve({ ...result, durationMs: performance.now() - started })
    }
    const onMessage = (event: MessageEvent) => {
      if (event.source !== frame.contentWindow || event.data?.type !== 'code-trainer:dom-result' || event.data.token !== token) return
      finish(event.data.result as ExecutionResult)
    }
    const timer = setTimeout(() => finish({ success: false, error: { message: 'Your preview took too long to run.', raw: `execution exceeded ${timeoutMs}ms` }, logs: [], probes: {}, durationMs: timeoutMs, timedOut: true }), timeoutMs)
    window.addEventListener('message', onMessage)
    document.body.append(frame)
    frame.srcdoc = buildDomSandboxDocument(source, capabilities, maxOutputBytes, token, probes)
  })
}

export function resetDomSandbox(): void {
  for (const frame of [...activeFrames]) {
    frame.srcdoc = ''
    frame.remove()
    activeFrames.delete(frame)
  }
}
