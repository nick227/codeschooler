import { CATEGORIES } from './categories.js';

// Saving and loading the ledger. The storage object is passed in, so the same
// code works with localStorage in the browser and a fake in tests.

export const STORAGE_KEY = 'expense-tracker:v1';

export function saveLedger(storage, ledger) {
  // Milestone 4: store the ledger as JSON under STORAGE_KEY.
}

export function loadLedger(storage) {
  // Milestone 4: return the saved ledger, or [] when nothing is saved, the
  // JSON is broken, or any entry is not { id: integer, description: string,
  // cents: positive integer, category: known id }.
  return [];
}
