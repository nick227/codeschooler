import { formatMoney } from './format.js';

// Rendering helpers: they turn data into DOM nodes.

export function renderReceipt(container, breakdown) {
  // Milestone 4: replace the container's contents with two paragraphs:
  //   <p id="tip-amount">Tip: $4.00</p>
  //   <p id="tip-total">Total: $24.00</p>
  // Use formatMoney() for both amounts.
}

export function renderError(errorElement, message) {
  errorElement.textContent = message;
  errorElement.hidden = !message;
}
