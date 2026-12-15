import { CATEGORIES } from './categories.js';

// Reporting over the ledger. Everything is in whole cents.

export function totalForCategory(ledger, category) {
  // The sum of cents for entries in this category (0 if none).
  return 0;
}

export function totalsByCategory(ledger) {
  // An object with every category id as a key and its total as
  // the value, for example { food: 1250, transport: 0, housing: 0, fun: 300 }.
  return {};
}

export function grandTotal(ledger) {
  // The sum of cents for every entry.
  return 0;
}
