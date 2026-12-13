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
  // Milestone 4: start from loadLedger(storage) when storage is given.
  let ledger = initial;

  function update() {
    renderExpenses(elements, ledger);
    renderSummary(elements, ledger);
    // Milestone 4: save the ledger when storage is given.
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const result = parseExpense({
      description: form.querySelector('#description').value,
      amount: form.querySelector('#amount').value,
      category: form.querySelector('#category').value,
    });
    if (!result.ok) {
      error.textContent = MESSAGES[result.error];
      error.hidden = false;
      return;
    }
    error.hidden = true;
    ledger = addExpense(ledger, result.entry);
    form.querySelector('#description').value = '';
    form.querySelector('#amount').value = '';
    update();
  });
  // Milestone 4: clicking a .delete button removes that entry.

  update();
}

const app = document.getElementById('expense-app');
if (app) mountTracker(app, { storage: globalThis.localStorage });
