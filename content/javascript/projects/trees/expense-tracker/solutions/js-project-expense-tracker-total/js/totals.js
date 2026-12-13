import { CATEGORIES } from './categories.js';

// Reporting over the ledger. Everything is in whole cents.

export function totalForCategory(ledger, category) {
  return ledger
    .filter((entry) => entry.category === category)
    .reduce((sum, entry) => sum + entry.cents, 0);
}

export function totalsByCategory(ledger) {
  const totals = {};
  for (const category of CATEGORIES) totals[category.id] = totalForCategory(ledger, category.id);
  return totals;
}

export function grandTotal(ledger) {
  return ledger.reduce((sum, entry) => sum + entry.cents, 0);
}
