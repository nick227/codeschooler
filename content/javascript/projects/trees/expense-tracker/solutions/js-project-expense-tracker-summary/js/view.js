import { CATEGORIES, categoryLabel } from './categories.js';
import { formatCents } from './money.js';
import { totalsByCategory, grandTotal } from './totals.js';

export function expenseSummary(label, cents) {
  return `${label}: ${formatCents(cents)}`;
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
  elements.list.replaceChildren(...ledger.map(createRow));
  elements.empty.hidden = ledger.length > 0;
}

export function renderSummary(elements, ledger) {
  const totals = totalsByCategory(ledger);
  elements.totals.replaceChildren(...CATEGORIES.map((category) => {
    const item = document.createElement('li');
    item.textContent = expenseSummary(category.label, totals[category.id]);
    return item;
  }));
  elements.grand.textContent = `Total: ${formatCents(grandTotal(ledger))}`;
}
