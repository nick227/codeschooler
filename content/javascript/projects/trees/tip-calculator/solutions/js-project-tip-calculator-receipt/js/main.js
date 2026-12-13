import { validateTipInputs, tipBreakdown } from './calc.js';
import { renderReceipt, renderError } from './receipt.js';

// Entry module: reads the form, calls the calculation module,
// and asks the rendering module to update the page.

export function readForm(app) {
  return {
    bill: Number(app.querySelector('#bill').value),
    tipRate: Number(app.querySelector('#tip-rate').value),
  };
}

export function mountTipCalculator(app) {
  const form = app.querySelector('#tip-form');
  const receipt = app.querySelector('#receipt');
  const error = app.querySelector('#error');

  function update() {
    const { bill, tipRate } = readForm(app);
    const result = validateTipInputs(bill, tipRate);
    if (!result.ok) {
      renderError(error, result.error === 'invalid-rate'
        ? 'Choose a tip between 0% and 100%.'
        : 'Enter a bill amount of $0 or more.');
      receipt.replaceChildren();
      return;
    }
    renderError(error, '');
    renderReceipt(receipt, tipBreakdown(bill, tipRate));
  }

  form.addEventListener('input', update);
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    update();
  });
  update();
}

const app = document.querySelector('#tip-app');
if (app) mountTipCalculator(app);
