import { validateTipInputs, tipBreakdown, validatePeople, splitTotal } from './calc.js';
import { renderReceipt, renderError } from './receipt.js';

// Entry module: reads the form, calls the calculation module,
// and asks the rendering module to update the page.

export function readForm(app) {
  return {
    bill: Number(app.querySelector('#bill').value),
    tipRate: Number(app.querySelector('#tip-rate').value),
    people: Number(app.querySelector('#people').value),
  };
}

export function mountTipCalculator(app) {
  const form = app.querySelector('#tip-form');
  const receipt = app.querySelector('#receipt');
  const error = app.querySelector('#error');

  function showError(message) {
    renderError(error, message);
    receipt.replaceChildren();
  }

  function update() {
    const { bill, tipRate, people } = readForm(app);
    const result = validateTipInputs(bill, tipRate);
    if (!result.ok) {
      showError(result.error === 'invalid-rate'
        ? 'Choose a tip between 0% and 100%.'
        : 'Enter a bill amount of $0 or more.');
      return;
    }
    if (!validatePeople(people)) {
      showError('Split between at least 1 person.');
      return;
    }
    renderError(error, '');
    const breakdown = tipBreakdown(bill, tipRate);
    renderReceipt(receipt, breakdown, people, splitTotal(breakdown.total, people));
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
