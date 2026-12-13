import { CATEGORIES } from './categories.js';

// The ledger is an array of entries { id, description, cents, category }.
// These functions validate input and return new arrays; they never change
// the ledger they receive.

export function parseExpense({ description, amount, category }) {
  // Milestone 1: turn raw form values into an entry.
  //   blank description (after trimming)            → { ok: false, error: "missing-description" }
  //   amount that is not a number above 0            → { ok: false, error: "invalid-amount" }
  //   category that is not one of CATEGORIES' ids    → { ok: false, error: "invalid-category" }
  // Otherwise { ok: true, entry: { description, cents, category } } where
  // cents is the dollar amount converted to whole cents (12.5 → 1250).
  return { ok: false, error: 'missing-description' };
}

export function addExpense(ledger, entry) {
  // Milestone 1: return a new ledger with the entry appended and given an id
  // one higher than the largest id so far (1 for an empty ledger).
  return ledger;
}

export function removeExpense(ledger, id) {
  // Milestone 4: return a new ledger without the entry that has this id.
  return ledger;
}
