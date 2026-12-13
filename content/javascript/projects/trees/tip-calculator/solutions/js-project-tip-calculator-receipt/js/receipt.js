import { formatMoney } from './format.js';

// Rendering helpers: they turn data into DOM nodes.

export function renderReceipt(container, breakdown) {
  const tip = document.createElement('p');
  tip.id = 'tip-amount';
  tip.textContent = 'Tip: ' + formatMoney(breakdown.tip);

  const total = document.createElement('p');
  total.id = 'tip-total';
  total.textContent = 'Total: ' + formatMoney(breakdown.total);

  container.replaceChildren(tip, total);
}

export function renderError(errorElement, message) {
  errorElement.textContent = message;
  errorElement.hidden = !message;
}
