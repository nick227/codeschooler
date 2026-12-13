import { CATEGORIES } from './categories.js';

// The ledger is an array of entries { id, description, cents, category }.
// These functions validate input and return new arrays; they never change
// the ledger they receive.

export function parseExpense({ description, amount, category }) {
  const text = String(description ?? '').trim();
  if (text === '') return { ok: false, error: 'missing-description' };
  const dollars = typeof amount === 'string' && amount.trim() === '' ? NaN : Number(amount);
  if (!Number.isFinite(dollars) || dollars <= 0) return { ok: false, error: 'invalid-amount' };
  if (!CATEGORIES.some((item) => item.id === category)) return { ok: false, error: 'invalid-category' };
  return { ok: true, entry: { description: text, cents: Math.round(dollars * 100), category } };
}

export function addExpense(ledger, entry) {
  const id = ledger.reduce((max, item) => Math.max(max, item.id), 0) + 1;
  return [...ledger, { id, ...entry }];
}

export function removeExpense(ledger, id) {
  // Milestone 4: return a new ledger without the entry that has this id.
  return ledger;
}
