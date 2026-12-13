// Integration checks: mount the learner's real index.html, drive the form
// with input events, and read what the page shows.
import { bodyHtml } from 'virtual:project';
import { renderReceipt } from '../js/receipt.js';
import { mountTipCalculator } from '../js/main.js';
import { splitTotal, validatePeople } from '../js/calc.js';

export { splitTotal, validatePeople };

function texts(container) {
  if (!container) return [];
  return Array.from(container.querySelectorAll('p')).map((line) => line.textContent.trim());
}

function mount() {
  const root = document.getElementById('preview-root');
  root.innerHTML = bodyHtml();
  const app = root.querySelector('#tip-app');
  if (!app) throw new Error('index.html needs <main id="tip-app">');
  mountTipCalculator(app);
  return app;
}

function setField(app, selector, value) {
  const field = app.querySelector(selector);
  if (!field) throw new Error('index.html is missing ' + selector);
  field.value = String(value);
  field.dispatchEvent(new Event('input', { bubbles: true }));
}

export function receiptLines(bill, tipRate) {
  const root = document.getElementById('preview-root');
  root.innerHTML = '';
  const box = document.createElement('section');
  root.appendChild(box);
  renderReceipt(box, { tip: bill * tipRate, total: bill + bill * tipRate });
  renderReceipt(box, { tip: bill * tipRate, total: bill + bill * tipRate });
  return texts(box);
}

export function typingUpdatesReceipt() {
  const app = mount();
  setField(app, '#bill', 50);
  setField(app, '#tip-rate', '0.1');
  return texts(app.querySelector('#receipt'));
}

export function invalidBillShowsError() {
  const app = mount();
  setField(app, '#bill', -5);
  const error = app.querySelector('#error');
  return {
    errorShown: Boolean(error && !error.hidden && error.textContent.trim().length > 0),
    receiptLines: texts(app.querySelector('#receipt')).length,
  };
}

export function recoversAfterError() {
  const app = mount();
  setField(app, '#bill', -5);
  setField(app, '#bill', 20);
  setField(app, '#tip-rate', '0.2');
  const error = app.querySelector('#error');
  return { errorHidden: Boolean(error && error.hidden), lines: texts(app.querySelector('#receipt')) };
}

export function splittingShowsEachShare() {
  const app = mount();
  setField(app, '#bill', 48);
  setField(app, '#tip-rate', '0.25');
  setField(app, '#people', 4);
  return texts(app.querySelector('#receipt'));
}

export function zeroPeopleShowsError() {
  const app = mount();
  setField(app, '#people', 0);
  const error = app.querySelector('#error');
  return {
    errorShown: Boolean(error && !error.hidden && error.textContent.trim().length > 0),
    receiptLines: texts(app.querySelector('#receipt')).length,
  };
}
