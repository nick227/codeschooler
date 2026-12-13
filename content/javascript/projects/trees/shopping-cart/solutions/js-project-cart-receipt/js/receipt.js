import { formatCents } from './money.js';

export function lineText(line) {
  return `${line.qty} × ${line.name} — ${formatCents(line.priceCents * line.qty)}`;
}

export function receiptLines(cart) {
  return cart.map(lineText);
}

const STEPS = [
  { change: -1, text: '−', verb: 'Remove one' },
  { change: 1, text: '+', verb: 'Add one' },
];

// Builds one cart line with − and + buttons. Complete.
function createLine(line) {
  const item = document.createElement('li');
  const label = document.createElement('span');
  label.className = 'line-label';
  label.textContent = lineText(line);
  const qty = document.createElement('span');
  qty.className = 'qty';
  for (const step of STEPS) {
    const button = document.createElement('button');
    button.setAttribute('type', 'button');
    button.dataset.id = line.id;
    button.dataset.change = String(step.change);
    button.textContent = step.text;
    button.setAttribute('aria-label', `${step.verb} ${line.name}`);
    qty.append(button);
  }
  item.append(label, qty);
  return item;
}

export function renderCart(elements, cart, checkout) {
  elements.lines.replaceChildren(...cart.map(createLine));
  elements.subtotal.textContent = formatCents(checkout.subtotal(cart));
  elements.total.textContent = formatCents(checkout.total(cart));
  elements.empty.hidden = cart.length > 0;
}
