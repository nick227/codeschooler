import { matchesQuery, projectDoc } from './matcher.js';

export function createCollection(name, initialDocs = []) {
  const docs = [];
  let seq = 1;

  function insert(doc) {
    const copy = structuredClone(doc && typeof doc === 'object' ? doc : {});
    if (copy._id === undefined) {
      copy._id = `${name}-${seq++}`;
    } else if (docs.some((d) => d._id === copy._id)) {
      throw new Error(`Duplicate _id "${copy._id}" in collection "${name}"`);
    }
    docs.push(copy);
    return structuredClone(copy);
  }

  for (const item of initialDocs) insert(item);

  return {
    name,
    insert,
    find(query = {}, options = {}) {
      let matched = docs.filter((d) => matchesQuery(d, query)).map((d) => structuredClone(d));
      if (options.sort && typeof options.sort === 'object') {
        const entries = Object.entries(options.sort);
        matched.sort((a, b) => {
          for (const [field, dir] of entries) {
            if (a[field] === b[field]) continue;
            return (a[field] < b[field] ? -1 : 1) * (dir < 0 ? -1 : 1);
          }
          return 0;
        });
      }
      if (typeof options.limit === 'number' && options.limit >= 0) {
        matched = matched.slice(0, options.limit);
      }
      return matched.map((d) => projectDoc(d, options.projection));
    },
    updateOne(query, update) {
      const target = docs.find((d) => matchesQuery(d, query));
      if (!target) return false;
      const patch = update?.$set && typeof update.$set === 'object' ? update.$set : {};
      for (const [k, v] of Object.entries(patch)) {
        if (k !== '_id') target[k] = structuredClone(v);
      }
      return true;
    },
    deleteOne(query) {
      const idx = docs.findIndex((d) => matchesQuery(d, query));
      if (idx === -1) return false;
      docs.splice(idx, 1);
      return true;
    },
    count() {
      return docs.length;
    },
  };
}
