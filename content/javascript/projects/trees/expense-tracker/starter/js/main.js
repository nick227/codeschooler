import { parseExpense, addExpense, removeExpense } from './ledger.js';
import { renderExpenses, renderSummary } from './view.js';
import { loadLedger, saveLedger } from './storage.js';

const MESSAGES = {
  'missing-description': 'Describe the expense.',
  'invalid-amount': 'Enter an amount above $0.',
  'invalid-category': 'Choose a category.',
};

// Owns the ledger and keeps the list and the summary in step with it.
export function mountTracker(app, { storage = null, initial = [] } = {}) {
  const form = app.querySelector('#expense-form');
  const error = app.querySelector('#form-error');
  const elements = {
    list: app.querySelector('#expense-list'),
    empty: app.querySelector('#no-expenses'),
    totals: app.querySelector('#category-totals'),
    grand: app.querySelector('#grand-total'),
  };
  // Start from loadLedger(storage) when storage is given.
  let ledger = initial;

  function update() {
    renderExpenses(elements, ledger);
    renderSummary(elements, ledger);
    // Save the ledger when storage is given.
  }

  // On submit, parse the form values. Show MESSAGES[error] in
  // #form-error when invalid; otherwise add the entry, hide the error, clear
  // the description and amount, and update.
  // Clicking a .delete button removes that entry.

  update();
}

const app = document.getElementById('expense-app');
if (app) mountTracker(app, { storage: globalThis.localStorage });
