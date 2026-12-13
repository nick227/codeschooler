// Filtering rules. Each function returns a new array and never changes its input.

export function activeItems(items) {
  // Milestone 1: keep only the items whose active property is true.
  return items;
}

export function itemsMatchingQuery(items, query) {
  // Milestone 2: keep items whose name or role contains the query, ignoring
  // case and surrounding spaces. A blank query keeps every item.
  return items;
}

export function searchResults(items, { query = '', activeOnly = false } = {}) {
  // Milestone 4: combine the two filters above.
  return items;
}
