export const SNAPSHOT_LIMITS = {
  maxDepth: 4,
  maxCollectionItems: 25,
  maxStringLength: 300,
  maxNodes: 120,
  maxErrorLength: 500,
} as const

export type ValueSnapshot =
  | { kind: 'undefined' }
  | { kind: 'null' }
  | { kind: 'boolean'; value: boolean }
  | { kind: 'number'; value: number; special?: 'NaN' | 'Infinity' | '-Infinity' | '-0' }
  | { kind: 'string'; value: string; truncated?: boolean; length?: number }
  | { kind: 'bigint'; text: string }
  | { kind: 'symbol'; description: string }
  | { kind: 'function'; name?: string }
  | { kind: 'date'; iso: string }
  | { kind: 'regexp'; source: string; flags: string }
  | { kind: 'error'; name: string; message: string }
  | { kind: 'circular' }
  | { kind: 'array'; length: number; items: ValueSnapshot[]; truncated?: boolean }
  | { kind: 'object'; keysCount: number; entries: Array<[string, ValueSnapshot]>; truncated?: boolean }
  | { kind: 'map'; size: number; entries: Array<[ValueSnapshot, ValueSnapshot]>; truncated?: boolean }
  | { kind: 'set'; size: number; items: ValueSnapshot[]; truncated?: boolean }
  | { kind: 'unserializable'; tag: string }

export function truncateErrorText(text: string, maxLength = SNAPSHOT_LIMITS.maxErrorLength): string {
  if (text.length <= maxLength) return text
  return `${text.slice(0, Math.max(1, maxLength - 1))}…`
}

function safeObjectTag(value: object): string {
  try {
    const tag = Object.prototype.toString.call(value)
    if (tag.startsWith('[object ') && tag.endsWith(']')) {
      return tag.slice(8, -1)
    }
    return tag
  } catch {
    return 'Object'
  }
}

export function snapshotValue(value: unknown): ValueSnapshot {
  const ancestors = new Set<object>()
  const budget = { nodes: 0 }
  const { maxDepth, maxCollectionItems, maxStringLength, maxNodes, maxErrorLength } = SNAPSHOT_LIMITS

  function visit(current: unknown, depth: number): ValueSnapshot {
    if (budget.nodes >= maxNodes) {
      if (Array.isArray(current)) return { kind: 'array', length: current.length, items: [], truncated: true }
      if (typeof current === 'object' && current !== null) {
        try {
          return { kind: 'object', keysCount: Object.keys(current).length, entries: [], truncated: true }
        } catch {
          return { kind: 'unserializable', tag: safeObjectTag(current) }
        }
      }
    }
    budget.nodes += 1

    if (current === undefined) return { kind: 'undefined' }
    if (current === null) return { kind: 'null' }

    const kind = typeof current
    if (kind === 'boolean') return { kind: 'boolean', value: current as boolean }
    if (kind === 'number') {
      const num = current as number
      if (Number.isNaN(num)) return { kind: 'number', value: 0, special: 'NaN' }
      if (num === Infinity) return { kind: 'number', value: 0, special: 'Infinity' }
      if (num === -Infinity) return { kind: 'number', value: 0, special: '-Infinity' }
      if (Object.is(num, -0)) return { kind: 'number', value: 0, special: '-0' }
      return { kind: 'number', value: num }
    }
    if (kind === 'string') {
      const str = current as string
      if (str.length > maxStringLength) {
        return { kind: 'string', value: str.slice(0, maxStringLength), truncated: true, length: str.length }
      }
      return { kind: 'string', value: str }
    }
    if (kind === 'bigint') return { kind: 'bigint', text: String(current) }
    if (kind === 'symbol') return { kind: 'symbol', description: (current as symbol).description ?? '' }
    if (kind === 'function') {
      const fn = current as { name?: string }
      return fn.name ? { kind: 'function', name: String(fn.name) } : { kind: 'function' }
    }

    if (kind !== 'object') {
      return { kind: 'unserializable', tag: kind }
    }

    const obj = current as object
    if (ancestors.has(obj)) return { kind: 'circular' }

    const tag = safeObjectTag(obj)
    if (tag === 'Date' || obj instanceof Date) {
      const time = (obj as Date).getTime()
      return { kind: 'date', iso: Number.isNaN(time) ? 'Invalid Date' : (obj as Date).toISOString() }
    }
    if (tag === 'RegExp' || obj instanceof RegExp) {
      const re = obj as RegExp
      return { kind: 'regexp', source: re.source, flags: re.flags }
    }
    if (tag === 'Error' || obj instanceof Error) {
      const err = obj as Error
      return {
        kind: 'error',
        name: String(err.name || 'Error'),
        message: truncateErrorText(String(err.message || ''), maxErrorLength),
      }
    }

    ancestors.add(obj)
    try {
      if (Array.isArray(obj)) {
        if (depth >= maxDepth) {
          return { kind: 'array', length: obj.length, items: [], truncated: obj.length > 0 }
        }
        const limit = Math.min(obj.length, maxCollectionItems)
        const items: ValueSnapshot[] = []
        let truncated = obj.length > limit
        for (let index = 0; index < limit; index += 1) {
          if (budget.nodes >= maxNodes) {
            truncated = true
            break
          }
          items.push(index in obj ? visit(obj[index], depth + 1) : { kind: 'undefined' })
        }
        return truncated
          ? { kind: 'array', length: obj.length, items, truncated: true }
          : { kind: 'array', length: obj.length, items }
      }

      if (tag === 'Map' || obj instanceof Map) {
        const map = obj as Map<unknown, unknown>
        if (depth >= maxDepth) {
          return { kind: 'map', size: map.size, entries: [], truncated: map.size > 0 }
        }
        const entries: Array<[ValueSnapshot, ValueSnapshot]> = []
        let truncated = map.size > maxCollectionItems
        let count = 0
        for (const [k, v] of map.entries()) {
          if (count >= maxCollectionItems || budget.nodes >= maxNodes) {
            truncated = true
            break
          }
          entries.push([visit(k, depth + 1), visit(v, depth + 1)])
          count += 1
        }
        return truncated
          ? { kind: 'map', size: map.size, entries, truncated: true }
          : { kind: 'map', size: map.size, entries }
      }

      if (tag === 'Set' || obj instanceof Set) {
        const set = obj as Set<unknown>
        if (depth >= maxDepth) {
          return { kind: 'set', size: set.size, items: [], truncated: set.size > 0 }
        }
        const items: ValueSnapshot[] = []
        let truncated = set.size > maxCollectionItems
        let count = 0
        for (const item of set.values()) {
          if (count >= maxCollectionItems || budget.nodes >= maxNodes) {
            truncated = true
            break
          }
          items.push(visit(item, depth + 1))
          count += 1
        }
        return truncated
          ? { kind: 'set', size: set.size, items, truncated: true }
          : { kind: 'set', size: set.size, items }
      }

      if (tag === 'Object') {
        let keys: string[]
        try {
          keys = Object.keys(obj)
        } catch {
          return { kind: 'unserializable', tag }
        }
        if (depth >= maxDepth) {
          return { kind: 'object', keysCount: keys.length, entries: [], truncated: keys.length > 0 }
        }
        const limit = Math.min(keys.length, maxCollectionItems)
        const entries: Array<[string, ValueSnapshot]> = []
        let truncated = keys.length > limit
        for (let index = 0; index < limit; index += 1) {
          if (budget.nodes >= maxNodes) {
            truncated = true
            break
          }
          const key = keys[index]!
          try {
            entries.push([key, visit((obj as Record<string, unknown>)[key], depth + 1)])
          } catch (err) {
            const message = err instanceof Error ? err.message : String(err)
            entries.push([key, { kind: 'error', name: err instanceof Error ? err.name : 'Error', message: truncateErrorText(message, maxErrorLength) }])
          }
        }
        return truncated
          ? { kind: 'object', keysCount: keys.length, entries, truncated: true }
          : { kind: 'object', keysCount: keys.length, entries }
      }

      return { kind: 'unserializable', tag }
    } finally {
      ancestors.delete(obj)
    }
  }

  return visit(value, 0)
}

export interface FormatSnapshotOptions {
  compact?: boolean
  maxLength?: number
}

function formatKey(key: string): string {
  return /^[A-Za-z_$][\w$]*$/.test(key) ? key : JSON.stringify(key)
}

export function formatSnapshot(snapshot: ValueSnapshot, options: FormatSnapshotOptions = {}): string {
  const compact = options.compact ?? false
  const render = (node: ValueSnapshot): string => {
    switch (node.kind) {
      case 'undefined':
        return 'undefined'
      case 'null':
        return 'null'
      case 'boolean':
        return node.value ? 'true' : 'false'
      case 'number':
        return node.special ?? String(node.value)
      case 'string':
        return node.truncated
          ? `${JSON.stringify(node.value)}… (${node.length ?? node.value.length} chars)`
          : JSON.stringify(node.value)
      case 'bigint':
        return `${node.text}n`
      case 'symbol':
        return node.description ? `Symbol(${JSON.stringify(node.description)})` : 'Symbol()'
      case 'function':
        return node.name ? `[Function: ${node.name}]` : '[Function]'
      case 'date':
        return node.iso === 'Invalid Date' ? 'Invalid Date' : `Date(${node.iso})`
      case 'regexp':
        return `/${node.source}/${node.flags}`
      case 'error':
        return node.message ? `${node.name}: ${node.message}` : node.name
      case 'circular':
        return '[Circular]'
      case 'unserializable':
        return `[${node.tag}]`
      case 'array': {
        if (node.items.length === 0) {
          return node.truncated ? `[… (${node.length} items)]` : '[]'
        }
        const parts = node.items.map(render)
        if (node.truncated) parts.push(`… (${node.length} items total)`)
        return `[${parts.join(', ')}]`
      }
      case 'object': {
        if (node.entries.length === 0) {
          return node.truncated ? `{… (${node.keysCount} keys)}` : '{}'
        }
        const parts = node.entries.map(([key, val]) => `${formatKey(key)}: ${render(val)}`)
        if (node.truncated) parts.push(`… (${node.keysCount} keys total)`)
        return compact ? `{ ${parts.join(', ')} }` : `{ ${parts.join(', ')} }`
      }
      case 'map': {
        if (node.entries.length === 0) {
          return node.truncated ? `Map(${node.size}) {…}` : 'Map(0) {}'
        }
        const parts = node.entries.map(([k, v]) => `${render(k)} => ${render(v)}`)
        if (node.truncated) parts.push(`… (${node.size} entries total)`)
        return `Map(${node.size}) { ${parts.join(', ')} }`
      }
      case 'set': {
        if (node.items.length === 0) {
          return node.truncated ? `Set(${node.size}) {…}` : 'Set(0) {}'
        }
        const parts = node.items.map(render)
        if (node.truncated) parts.push(`… (${node.size} items total)`)
        return `Set(${node.size}) { ${parts.join(', ')} }`
      }
    }
  }

  const text = render(snapshot)
  if (options.maxLength && text.length > options.maxLength) {
    return `${text.slice(0, Math.max(1, options.maxLength - 1))}…`
  }
  return text
}

/**
 * Generates self-contained JS helpers matching `snapshotValue` and `truncateErrorText`
 * for Worker, QuickJS, and DOM iframe sandboxes.
 */
export function buildInlineSnapshotHelpers(prefix: string): string {
  const n = (name: string) => `${prefix}${name}`
  const { maxDepth, maxCollectionItems, maxStringLength, maxNodes, maxErrorLength } = SNAPSHOT_LIMITS
  return `
function ${n('truncateText')}(text, maxLength) {
  const s = String(text);
  return s.length <= maxLength ? s : s.slice(0, Math.max(1, maxLength - 1)) + "…";
}
function ${n('safeTag')}(v) {
  try {
    const t = Object.prototype.toString.call(v);
    return t.startsWith("[object ") && t.endsWith("]") ? t.slice(8, -1) : t;
  } catch { return "Object"; }
}
function ${n('snapshotValue')}(value) {
  const ancestors = new Set();
  const budget = { nodes: 0 };
  const maxDepth = ${maxDepth};
  const maxItems = ${maxCollectionItems};
  const maxStr = ${maxStringLength};
  const maxNodes = ${maxNodes};
  const maxErr = ${maxErrorLength};
  function visit(cur, depth) {
    if (budget.nodes >= maxNodes) {
      if (Array.isArray(cur)) return { kind: "array", length: cur.length, items: [], truncated: true };
      if (typeof cur === "object" && cur !== null) {
        try { return { kind: "object", keysCount: Object.keys(cur).length, entries: [], truncated: true }; }
        catch { return { kind: "unserializable", tag: ${n('safeTag')}(cur) }; }
      }
    }
    budget.nodes += 1;
    if (cur === undefined) return { kind: "undefined" };
    if (cur === null) return { kind: "null" };
    const k = typeof cur;
    if (k === "boolean") return { kind: "boolean", value: cur };
    if (k === "number") {
      if (Number.isNaN(cur)) return { kind: "number", value: 0, special: "NaN" };
      if (cur === Infinity) return { kind: "number", value: 0, special: "Infinity" };
      if (cur === -Infinity) return { kind: "number", value: 0, special: "-Infinity" };
      if (Object.is(cur, -0)) return { kind: "number", value: 0, special: "-0" };
      return { kind: "number", value: cur };
    }
    if (k === "string") {
      return cur.length > maxStr
        ? { kind: "string", value: cur.slice(0, maxStr), truncated: true, length: cur.length }
        : { kind: "string", value: cur };
    }
    if (k === "bigint") return { kind: "bigint", text: String(cur) };
    if (k === "symbol") return { kind: "symbol", description: cur.description === undefined ? "" : String(cur.description) };
    if (k === "function") return cur.name ? { kind: "function", name: String(cur.name) } : { kind: "function" };
    if (k !== "object") return { kind: "unserializable", tag: k };
    if (ancestors.has(cur)) return { kind: "circular" };
    const tag = ${n('safeTag')}(cur);
    if (tag === "Date" || cur instanceof Date) {
      const time = cur.getTime();
      return { kind: "date", iso: Number.isNaN(time) ? "Invalid Date" : cur.toISOString() };
    }
    if (tag === "RegExp" || cur instanceof RegExp) {
      return { kind: "regexp", source: String(cur.source), flags: String(cur.flags) };
    }
    if (tag === "Error" || cur instanceof Error) {
      return {
        kind: "error",
        name: String(cur.name || "Error"),
        message: ${n('truncateText')}(cur.message || "", maxErr),
      };
    }
    ancestors.add(cur);
    try {
      if (Array.isArray(cur)) {
        if (depth >= maxDepth) return { kind: "array", length: cur.length, items: [], truncated: cur.length > 0 };
        const limit = Math.min(cur.length, maxItems);
        const items = [];
        let truncated = cur.length > limit;
        for (let i = 0; i < limit; i += 1) {
          if (budget.nodes >= maxNodes) { truncated = true; break; }
          items.push(i in cur ? visit(cur[i], depth + 1) : { kind: "undefined" });
        }
        return truncated ? { kind: "array", length: cur.length, items, truncated: true } : { kind: "array", length: cur.length, items };
      }
      if (tag === "Map" || cur instanceof Map) {
        if (depth >= maxDepth) return { kind: "map", size: cur.size, entries: [], truncated: cur.size > 0 };
        const entries = [];
        let truncated = cur.size > maxItems;
        let count = 0;
        for (const [mk, mv] of cur.entries()) {
          if (count >= maxItems || budget.nodes >= maxNodes) { truncated = true; break; }
          entries.push([visit(mk, depth + 1), visit(mv, depth + 1)]);
          count += 1;
        }
        return truncated ? { kind: "map", size: cur.size, entries, truncated: true } : { kind: "map", size: cur.size, entries };
      }
      if (tag === "Set" || cur instanceof Set) {
        if (depth >= maxDepth) return { kind: "set", size: cur.size, items: [], truncated: cur.size > 0 };
        const items = [];
        let truncated = cur.size > maxItems;
        let count = 0;
        for (const sv of cur.values()) {
          if (count >= maxItems || budget.nodes >= maxNodes) { truncated = true; break; }
          items.push(visit(sv, depth + 1));
          count += 1;
        }
        return truncated ? { kind: "set", size: cur.size, items, truncated: true } : { kind: "set", size: cur.size, items };
      }
      if (tag === "Object") {
        let keys;
        try { keys = Object.keys(cur); } catch { return { kind: "unserializable", tag }; }
        if (depth >= maxDepth) return { kind: "object", keysCount: keys.length, entries: [], truncated: keys.length > 0 };
        const limit = Math.min(keys.length, maxItems);
        const entries = [];
        let truncated = keys.length > limit;
        for (let i = 0; i < limit; i += 1) {
          if (budget.nodes >= maxNodes) { truncated = true; break; }
          const key = keys[i];
          try { entries.push([key, visit(cur[key], depth + 1)]); }
          catch (err) {
            entries.push([key, { kind: "error", name: err && err.name ? String(err.name) : "Error", message: ${n('truncateText')}(err && err.message ? err.message : String(err), maxErr) }]);
          }
        }
        return truncated ? { kind: "object", keysCount: keys.length, entries, truncated: true } : { kind: "object", keysCount: keys.length, entries };
      }
      return { kind: "unserializable", tag };
    } finally {
      ancestors.delete(cur);
    }
  }
  return visit(value, 0);
}
`
}
