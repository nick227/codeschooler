import { createCollection } from './collection.js';

export function createDatabase() {
  const collections = new Map();

  function collection(name, initialDocs) {
    if (!collections.has(name)) {
      collections.set(name, createCollection(name, initialDocs));
    } else if (Array.isArray(initialDocs)) {
      const col = collections.get(name);
      for (const doc of initialDocs) col.insert(doc);
    }
    return collections.get(name);
  }

  function lookup(sourceDocs, { from, localField, foreignField, as }) {
    const foreign = collection(from).find({});
    return sourceDocs.map((doc) => ({
      ...structuredClone(doc),
      [as]: foreign.filter((other) => other[foreignField] === doc[localField]).map((m) => structuredClone(m)),
    }));
  }

  return { collection, lookup };
}
