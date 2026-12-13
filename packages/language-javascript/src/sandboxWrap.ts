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
  if (${n('outputTruncated')}) return;
  const line = args.map(${n('stringifyLogArg')}).join(" ");
  const separatorBytes = ${n('logs')}.length > 0 ? 1 : 0;
  const remaining = ${n('maxOutputBytes')} - ${n('outputBytes')} - separatorBytes;
  if (remaining <= 0) { ${n('outputTruncated')} = true; return; }
  const lineBytes = ${n('utf8Size')}(line);
  if (lineBytes > remaining) {
    const partial = ${n('takeUtf8')}(line, remaining);
    if (partial.text.length > 0) ${n('logs')}.push(partial.text);
    ${n('outputBytes')} += separatorBytes + partial.bytes;
    ${n('outputTruncated')} = true;
    return;
  }
  ${n('logs')}.push(line);
  ${n('outputBytes')} += separatorBytes + lineBytes;
}
function ${n('toJsonSafe')}(v) {
  if (typeof v === "function") return "[Function]";
  if (typeof v === "undefined") return undefined;
  try { return JSON.parse(JSON.stringify(v)); } catch { return String(v); }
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

function probeStatements(prefix: string, probes: string[], awaitProbes: boolean): string {
  const n = (name: string) => `${prefix}${name}`
  return probes
    .map(
      (expr) => `
      try {
        let ${n('probeValue')} = ${expr};
        ${awaitProbes
          ? `if (${n('probeValue')} && typeof ${n('probeValue')}.then === "function") { ${n('probeValue')} = await ${n('probeValue')}; }
        ${n('probes')}[${JSON.stringify(expr)}] = { ok: true, value: ${n('toJsonSafe')}(${n('probeValue')}) };`
          : `if (${n('probeValue')} && typeof ${n('probeValue')}.then === "function") {
          ${n('probes')}[${JSON.stringify(expr)}] = { ok: false, error: "Promise did not settle before the time limit" };
          ${n('probeValue')}.then(
            (${n('settled')}) => { ${n('probes')}[${JSON.stringify(expr)}] = { ok: true, value: ${n('toJsonSafe')}(${n('settled')}) }; },
            (${n('rejected')}) => { ${n('probes')}[${JSON.stringify(expr)}] = { ok: false, error: ${n('rejected')} && ${n('rejected')}.message ? String(${n('rejected')}.message) : String(${n('rejected')}) }; },
          );
        } else {
          ${n('probes')}[${JSON.stringify(expr)}] = { ok: true, value: ${n('toJsonSafe')}(${n('probeValue')}) };
        }`}
      } catch (${n('probeErr')}) {
        ${n('probes')}[${JSON.stringify(expr)}] = { ok: false, error: ${n('probeErr')} && ${n('probeErr')}.message ? String(${n('probeErr')}.message) : String(${n('probeErr')}) };
      }`,
    )
    .join('\n')
}

function stateLocals(prefix: string, maxOutputBytes: number): string {
  const n = (name: string) => `${prefix}${name}`
  return `
const ${n('logs')} = [];
let ${n('outputBytes')} = 0;
let ${n('outputTruncated')} = false;
const ${n('maxOutputBytes')} = ${maxOutputBytes};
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

const ${n('learnerLogs')} = ${n('logs')}.slice();
const ${n('learnerOutputTruncated')} = ${n('outputTruncated')};
const ${n('probes')} = {};
${probeStatements(prefix, probeExpressions, true)}
return { logs: ${n('learnerLogs')}, probes: ${n('probes')}, outputTruncated: ${n('learnerOutputTruncated')} };
} catch (${n('runtimeErr')}) {
  return {
    logs: ${n('logs')},
    probes: {},
    outputTruncated: ${n('outputTruncated')},
    runtimeError: ${n('runtimeErr')} && ${n('runtimeErr')}.message ? String(${n('runtimeErr')}.message) : String(${n('runtimeErr')}),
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
const ${n('learnerLogs')} = ${n('logs')}.slice();
const ${n('probes')} = {};
${probeStatements(prefix, probeExpressions, false)}
return { logs: ${n('learnerLogs')}, probes: ${n('probes')}, outputTruncated: ${n('outputTruncated')} };
} catch (${n('runtimeErr')}) {
  return {
    logs: ${n('logs')},
    probes: {},
    outputTruncated: ${n('outputTruncated')},
    runtimeError: ${n('runtimeErr')} && ${n('runtimeErr')}.message ? String(${n('runtimeErr')}.message) : String(${n('runtimeErr')}),
  };
}
`
}
