import { buildInlineSnapshotHelpers, SNAPSHOT_LIMITS } from './snapshot'

/**
 * Shared Execution wrap policy for Worker (async) and QuickJS (sync).
 * Hosts only evaluate the returned string; DOM iframe remains a separate adapter.
 */

export interface SandboxWrapOptions {
  maxOutputBytes?: number
  /** Nonce-scoped local prefix — required for QuickJS so learner bindings cannot collide. */
  localPrefix?: string
}

function clampBytes(maxOutputBytes: number | undefined): number {
  return Math.max(1, Math.floor(maxOutputBytes ?? 64 * 1024))
}

function helpers(prefix: string): string {
  const n = (name: string) => `${prefix}${name}`
  return `
${buildInlineSnapshotHelpers(prefix)}
function ${n('utf8Size')}(text) {
  let bytes = 0;
  for (const char of text) {
    const point = char.codePointAt(0);
    bytes += point <= 0x7f ? 1 : point <= 0x7ff ? 2 : point <= 0xffff ? 3 : 4;
  }
  return bytes;
}
function ${n('takeUtf8')}(text, byteLimit) {
  let result = "";
  let bytes = 0;
  for (const char of text) {
    const point = char.codePointAt(0);
    const size = point <= 0x7f ? 1 : point <= 0x7ff ? 2 : point <= 0xffff ? 3 : 4;
    if (bytes + size > byteLimit) break;
    result += char;
    bytes += size;
  }
  return { text: result, bytes };
}
function ${n('stringifyLogArg')}(v) {
  if (typeof v === "string") return v;
  if (typeof v === "function") return "[Function]";
  if (typeof v === "undefined") return "undefined";
  try {
    const json = JSON.stringify(v);
    return typeof json === "string" ? json : String(v);
  } catch {
    try { return String(v); } catch { return "[Unprintable]"; }
  }
}
function ${n('appendLog')}(args) {
  const sink = ${n('activeSink')};
  if (sink.truncated) return;
  const line = args.map(${n('stringifyLogArg')}).join(" ");
  const separatorBytes = sink.logs.length > 0 ? 1 : 0;
  const remaining = sink.maxBytes - sink.bytes - separatorBytes;
  if (remaining <= 0) { sink.truncated = true; return; }
  const lineBytes = ${n('utf8Size')}(line);
  if (lineBytes > remaining) {
    const partial = ${n('takeUtf8')}(line, remaining);
    if (partial.text.length > 0) sink.logs.push(partial.text);
    sink.bytes += separatorBytes + partial.bytes;
    sink.truncated = true;
    return;
  }
  sink.logs.push(line);
  sink.bytes += separatorBytes + lineBytes;
}
function ${n('toJsonSafe')}(v) {
  if (typeof v === "function") return "[Function]";
  if (typeof v === "undefined") return undefined;
  try { return JSON.parse(JSON.stringify(v)); } catch { return String(v); }
}
function ${n('formatErrorMessage')}(err, includeName) {
  const maxErr = ${SNAPSHOT_LIMITS.maxErrorLength};
  if (err && typeof err === "object") {
    const name = err.name ? String(err.name) : "";
    const msg = err.message !== undefined ? String(err.message) : String(err);
    const full = includeName && name && !msg.startsWith(name) ? (msg ? name + ": " + msg : name) : msg;
    return ${n('truncateText')}(full || name || "Error", maxErr);
  }
  return ${n('truncateText')}(String(err), maxErr);
}
function ${n('makeProbeSuccess')}(val, sink) {
  const res = { ok: true, value: ${n('toJsonSafe')}(val), snapshot: ${n('snapshotValue')}(val) };
  if (sink.logs.length > 0) res.logs = sink.logs.slice();
  if (sink.truncated) res.logsTruncated = true;
  return res;
}
function ${n('makeProbeFailure')}(err, sink) {
  const res = {
    ok: false,
    error: ${n('formatErrorMessage')}(err, false),
  };
  if (err && typeof err === "object" && err.name) res.errorName = String(err.name);
  if (sink.logs.length > 0) res.logs = sink.logs.slice();
  if (sink.truncated) res.logsTruncated = true;
  return res;
}
`
}

function consoleShim(prefix: string): string {
  const n = (name: string) => `${prefix}${name}`
  return `
const console = {
  log: (...args) => { ${n('appendLog')}(args); },
  error: (...args) => { ${n('appendLog')}(args); },
  warn: (...args) => { ${n('appendLog')}(args); },
  info: (...args) => { ${n('appendLog')}(args); },
};
`
}

function probeStatements(prefix: string, probes: string[], awaitProbes: boolean, maxOutputBytes: number): string {
  const n = (name: string) => `${prefix}${name}`
  const probeLimit = Math.min(4096, maxOutputBytes)
  return probes
    .map(
      (expr) => `
      {
        const ${n('probeSink')} = { logs: [], bytes: 0, truncated: false, maxBytes: ${probeLimit} };
        ${n('activeSink')} = ${n('probeSink')};
        try {
          let ${n('probeValue')} = ${expr};
          ${awaitProbes
            ? `if (${n('probeValue')} && typeof ${n('probeValue')}.then === "function") { ${n('probeValue')} = await ${n('probeValue')}; }
          ${n('probes')}[${JSON.stringify(expr)}] = ${n('makeProbeSuccess')}(${n('probeValue')}, ${n('probeSink')});`
            : `if (${n('probeValue')} && typeof ${n('probeValue')}.then === "function") {
            ${n('probes')}[${JSON.stringify(expr)}] = { ok: false, error: "Promise did not settle before the time limit" };
            ${n('probeValue')}.then(
              (${n('settled')}) => { ${n('probes')}[${JSON.stringify(expr)}] = ${n('makeProbeSuccess')}(${n('settled')}, ${n('probeSink')}); },
              (${n('rejected')}) => { ${n('probes')}[${JSON.stringify(expr)}] = ${n('makeProbeFailure')}(${n('rejected')}, ${n('probeSink')}); },
            );
          } else {
            ${n('probes')}[${JSON.stringify(expr)}] = ${n('makeProbeSuccess')}(${n('probeValue')}, ${n('probeSink')});
          }`}
        } catch (${n('probeErr')}) {
          ${n('probes')}[${JSON.stringify(expr)}] = ${n('makeProbeFailure')}(${n('probeErr')}, ${n('probeSink')});
        } finally {
          ${n('activeSink')} = ${n('discardedSink')};
        }
      }`,
    )
    .join('\n')
}

function stateLocals(prefix: string, maxOutputBytes: number): string {
  const n = (name: string) => `${prefix}${name}`
  return `
const ${n('learnerSink')} = { logs: [], bytes: 0, truncated: false, maxBytes: ${maxOutputBytes} };
const ${n('discardedSink')} = { logs: [], bytes: 0, truncated: true, maxBytes: 0 };
let ${n('activeSink')} = ${n('learnerSink')};
`
}

/**
 * Worker / browser Function host — async IIFE with awaited probe promises.
 */
export function buildProgram(source: string, probeExpressions: string[], options: SandboxWrapOptions = {}): string {
  const maxOutputBytes = clampBytes(options.maxOutputBytes)
  const prefix = options.localPrefix ?? '__'
  const n = (name: string) => `${prefix}${name}`
  return `
"use strict";
return (async () => {
${stateLocals(prefix, maxOutputBytes)}
${helpers(prefix)}
${consoleShim(prefix)}

try {
${source}

const ${n('learnerLogs')} = ${n('learnerSink')}.logs.slice();
const ${n('learnerOutputTruncated')} = ${n('learnerSink')}.truncated;
${n('activeSink')} = ${n('discardedSink')};
const ${n('probes')} = {};
${probeStatements(prefix, probeExpressions, true, maxOutputBytes)}
return { logs: ${n('learnerLogs')}, probes: ${n('probes')}, outputTruncated: ${n('learnerOutputTruncated')} };
} catch (${n('runtimeErr')}) {
  ${n('activeSink')} = ${n('discardedSink')};
  return {
    logs: ${n('learnerSink')}.logs,
    probes: {},
    outputTruncated: ${n('learnerSink')}.truncated,
    runtimeError: ${n('formatErrorMessage')}(${n('runtimeErr')}, true),
  };
}
})();
`
}

/**
 * QuickJS sync host — nonce-prefixed locals; no await (isolate is sync).
 * Evaluate as `(function () { ${program} })()`. Promise-valued probes record
 * their settled value once the host drains pending jobs
 * (`runtime.executePendingJobs`) before dumping the returned object.
 */
export function buildSyncProgram(source: string, probeExpressions: string[], options: SandboxWrapOptions & { localPrefix: string }): string {
  const maxOutputBytes = clampBytes(options.maxOutputBytes)
  const prefix = options.localPrefix
  const n = (name: string) => `${prefix}${name}`
  return `"use strict";
${stateLocals(prefix, maxOutputBytes)}
${helpers(prefix)}
${consoleShim(prefix)}
try {
${source}
const ${n('learnerLogs')} = ${n('learnerSink')}.logs.slice();
const ${n('learnerOutputTruncated')} = ${n('learnerSink')}.truncated;
${n('activeSink')} = ${n('discardedSink')};
const ${n('probes')} = {};
${probeStatements(prefix, probeExpressions, false, maxOutputBytes)}
return { logs: ${n('learnerLogs')}, probes: ${n('probes')}, outputTruncated: ${n('learnerOutputTruncated')} };
} catch (${n('runtimeErr')}) {
  ${n('activeSink')} = ${n('discardedSink')};
  return {
    logs: ${n('learnerSink')}.logs,
    probes: {},
    outputTruncated: ${n('learnerSink')}.truncated,
    runtimeError: ${n('formatErrorMessage')}(${n('runtimeErr')}, true),
  };
}
`
}
