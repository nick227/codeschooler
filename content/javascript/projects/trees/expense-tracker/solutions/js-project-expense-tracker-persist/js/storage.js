import { CATEGORIES } from './categories.js';

// Saving and loading the ledger. The storage object is passed in, so the same
// code works with localStorage in the browser and a fake in tests.

export const STORAGE_KEY = 'expense-tracker:v1';

export function saveLedger(storage, ledger) {
  storage.setItem(STORAGE_KEY, JSON.stringify(ledger));
}

export function loadLedger(storage) {
  const raw = storage.getItem(STORAGE_KEY);
  if (raw === null) return [];
  try {
    const ledger = JSON.parse(raw);
    const valid = Array.isArray(ledger) && ledger.every((entry) =>
      entry
      && Number.isInteger(entry.id)
      && typeof entry.description === 'string'
      && Number.isInteger(entry.cents) && entry.cents > 0
      && CATEGORIES.some((category) => category.id === entry.category));
    return valid ? ledger : [];
  } catch {
    return [];
  }
}
