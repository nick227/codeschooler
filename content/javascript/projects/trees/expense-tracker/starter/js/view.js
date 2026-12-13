import { CATEGORIES, categoryLabel } from './categories.js';
import { formatCents } from './money.js';
import { totalsByCategory, grandTotal } from './totals.js';

export function expenseSummary(label, cents) {
  // Milestone 3: "Food: $12.50"
  return '';
}

// One expense row with a Delete button. Complete.
function createRow(entry) {
  const row = document.createElement('li');
  const text = document.createElement('span');
  text.className = 'row-label';
  text.textContent = `${entry.description} — ${formatCents(entry.cents)} (${categoryLabel(entry.category)})`;
  const remove = document.createElement('button');
  remove.setAttribute('type', 'button');
  remove.className = 'delete';
  remove.dataset.id = String(entry.id);
  remove.textContent = 'Delete';
  remove.setAttribute('aria-label', `Delete ${entry.description}`);
  row.append(text, remove);
  return row;
}

export function renderExpenses(elements, ledger) {
  // Milestone 3: fill elements.list with one createRow per entry (replacing
  // old rows) and show elements.empty only when the ledger is empty.
}

export function renderSummary(elements, ledger) {
  // Milestone 3: fill elements.totals with one <li> per category using
  // expenseSummary(label, total), in CATEGORIES order, and set
  // elements.grand to "Total: $…".
}
