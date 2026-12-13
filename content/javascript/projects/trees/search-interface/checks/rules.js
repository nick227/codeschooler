// Pure filter checks against a fixed list (stable even if people.json changes).
import { activeItems, itemsMatchingQuery, searchResults } from '../js/filters.js';
import { itemLabel } from '../js/format.js';

export const SAMPLE = [
  { id: 1, name: 'Ada Lovelace', role: 'Engineer', active: true },
  { id: 2, name: 'Alan Turing', role: 'Researcher', active: false },
  { id: 3, name: 'Grace Hopper', role: 'Engineering Manager', active: true },
];

const ids = (items) => items.map((item) => item.id);

export function activeIds() {
  return ids(activeItems(SAMPLE));
}

export function activeLeavesInputAlone() {
  const copy = SAMPLE.slice();
  const result = activeItems(copy);
  return { inputLength: copy.length, isNewArray: result !== copy };
}

export function matchingIds(query) {
  return ids(itemsMatchingQuery(SAMPLE, query));
}

export function searchIds(query, activeOnly) {
  return ids(searchResults(SAMPLE, { query, activeOnly }));
}

export function labelFor(index) {
  return itemLabel(SAMPLE[index]);
}
