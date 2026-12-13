import { formatCents } from './money.js';

export function lineText(line) {
  // Milestone 3: "2 × Green tea — $9.00" (the line's total, not the unit price)
  return '';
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
  // Milestone 3: show one createLine per cart line in elements.lines, the
  // formatted subtotal and total from checkout, and hide elements.empty
  // whenever the cart has lines.
}
