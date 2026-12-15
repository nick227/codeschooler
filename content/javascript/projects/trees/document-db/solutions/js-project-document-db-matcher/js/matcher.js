export function getByPath(obj, path) {
  const parts = String(path).split('.');
  let current = obj;
  for (const part of parts) {
    if (current === null || current === undefined || typeof current !== 'object') return undefined;
    current = current[part];
  }
  return current;
}

const OPERATORS = new Set(['$eq', '$gt', '$gte', '$lt', '$lte', '$in', '$contains']);

function matchesCondition(actual, condition) {
  if (condition && typeof condition === 'object' && !Array.isArray(condition)) {
    const keys = Object.keys(condition);
    if (keys.length > 0 && keys.every((k) => OPERATORS.has(k))) {
      for (const op of keys) {
        const expected = condition[op];
        if (op === '$eq' && actual !== expected) return false;
        if (op === '$gt' && !(typeof actual === 'number' && actual > expected)) return false;
        if (op === '$gte' && !(typeof actual === 'number' && actual >= expected)) return false;
        if (op === '$lt' && !(typeof actual === 'number' && actual < expected)) return false;
        if (op === '$lte' && !(typeof actual === 'number' && actual <= expected)) return false;
        if (op === '$in' && !(Array.isArray(expected) && expected.includes(actual))) return false;
        if (op === '$contains' && !(Array.isArray(actual) && actual.includes(expected))) return false;
      }
      return true;
    }
  }
  return actual === condition;
}

export function matchesQuery(doc, query = {}) {
  if (!query || typeof query !== 'object') return true;
  for (const [key, condition] of Object.entries(query)) {
    const actual = getByPath(doc, key);
    if (!matchesCondition(actual, condition)) return false;
  }
  return true;
}

export function projectDoc(doc, projection) {
  if (!projection || typeof projection !== 'object' || Object.keys(projection).length === 0) {
    return structuredClone(doc);
  }
  const entries = Object.entries(projection);
  const hasInclude = entries.some(([k, v]) => k !== '_id' && v === 1);
  if (hasInclude) {
    const out = {};
    if (projection._id !== 0 && doc._id !== undefined) out._id = doc._id;
    for (const [k, v] of entries) {
      if (v === 1 && doc[k] !== undefined) out[k] = structuredClone(doc[k]);
    }
    return out;
  }
  const out = structuredClone(doc);
  for (const [k, v] of entries) {
    if (v === 0) delete out[k];
  }
  return out;
}
