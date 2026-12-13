// Pure checks for parsing, the ledger and totals (no DOM).
import { parseExpense, addExpense, removeExpense } from '../js/ledger.js';
import { totalForCategory, totalsByCategory, grandTotal } from '../js/totals.js';

export { parseExpense };

export const SAMPLE = [
  { id: 1, description: 'Lunch', cents: 1250, category: 'food' },
  { id: 2, description: 'Bus', cents: 275, category: 'transport' },
  { id: 3, description: 'Groceries', cents: 4310, category: 'food' },
];

export function addToSample() {
  const next = addExpense(SAMPLE, { description: 'Movie', cents: 1400, category: 'fun' });
  return { added: next[next.length - 1], length: next.length, inputLength: SAMPLE.length };
}

export function addToEmpty() {
  return addExpense([], { description: 'Coffee', cents: 350, category: 'food' });
}

export function categoryTotal(category) {
  return totalForCategory(SAMPLE, category);
}

export function allTotals() {
  return totalsByCategory(SAMPLE);
}

export function sampleGrandTotal() {
  return grandTotal(SAMPLE);
}

export function removeFromSample(id) {
  const next = removeExpense(SAMPLE, id);
  return { ids: next.map((entry) => entry.id), inputLength: SAMPLE.length };
}
