import { formatMoney } from './format.js';

// Rendering helpers: they turn data into DOM nodes.

function line(id, text) {
  const paragraph = document.createElement('p');
  paragraph.id = id;
  paragraph.textContent = text;
  return paragraph;
}

export function renderReceipt(container, breakdown, people = 1, perPerson = breakdown.total) {
  const lines = [
    line('tip-amount', 'Tip: ' + formatMoney(breakdown.tip)),
    line('tip-total', 'Total: ' + formatMoney(breakdown.total)),
  ];
  if (people > 1) {
    lines.push(line('per-person', 'Each person: ' + formatMoney(perPerson)));
  }
  container.replaceChildren(...lines);
}

export function renderError(errorElement, message) {
  errorElement.textContent = message;
  errorElement.hidden = !message;
}
