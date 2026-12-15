// Query matching (dot-paths + operators) and field projection for documents.

export function getByPath(obj, path) {
  // Resolve dot-separated paths like 'address.city'.
  return undefined;
}

export function matchesQuery(doc, query = {}) {
  // Support exact equality and $eq, $gt, $gte, $lt, $lte, $in, $contains operators.
  return false;
}

export function projectDoc(doc, projection) {
  // Support inclusion ({ name: 1 }) and exclusion ({ secret: 0 }), preserving _id unless _id: 0.
  return { ...doc };
}
