// Filtering rules. Each function returns a new array and never changes its input.

export function activeItems(items) {
  return items.filter((item) => item.active === true);
}

export function itemsMatchingQuery(items, query) {
  const needle = String(query ?? '').trim().toLowerCase();
  if (needle === '') return items.slice();
  return items.filter((item) =>
    item.name.toLowerCase().includes(needle) || String(item.role ?? '').toLowerCase().includes(needle));
}

export function searchResults(items, { query = '', activeOnly = false } = {}) {
  const pool = activeOnly ? activeItems(items) : items;
  return itemsMatchingQuery(pool, query);
}
