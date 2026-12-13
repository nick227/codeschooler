// Integration checks: mount the learner's real index.html, fill and submit the
// form, delete rows, remount with a fake storage, and read the page.
import { bodyHtml } from 'virtual:project';
import { mountTracker } from '../js/main.js';
import { expenseSummary } from '../js/view.js';
import { STORAGE_KEY, loadLedger, saveLedger } from '../js/storage.js';
import { removeFromSample } from './rules.js';

export { expenseSummary, removeFromSample };

function fakeStorage(initial = {}) {
  const data = { ...initial };
  return {
    data,
    getItem: (key) => (Object.prototype.hasOwnProperty.call(data, key) ? data[key] : null),
    setItem: (key, value) => { data[key] = String(value); },
    removeItem: (key) => { delete data[key]; },
  };
}

function mount(options = {}) {
  const root = document.getElementById('preview-root');
  root.innerHTML = bodyHtml();
  const app = root.querySelector('#expense-app');
  if (!app) throw new Error('index.html needs <main id="expense-app">');
  mountTracker(app, options);
  return app;
}

function submit(app, { description, amount, category = 'food' }) {
  app.querySelector('#description').value = description;
  app.querySelector('#amount').value = String(amount);
  app.querySelector('#category').value = category;
  app.querySelector('#expense-form button[type="submit"]').click();
}

function page(app) {
  const empty = app.querySelector('#no-expenses');
  const error = app.querySelector('#form-error');
  return {
    rows: Array.from(app.querySelectorAll('#expense-list .row-label')).map((row) => row.textContent.trim()),
    totals: Array.from(app.querySelectorAll('#category-totals li')).map((item) => item.textContent.trim()),
    grand: app.querySelector('#grand-total').textContent.trim(),
    emptyShown: Boolean(empty && !empty.hidden),
    error: error && !error.hidden ? error.textContent.trim() : '',
  };
}

function remove(app, id) {
  const button = app.querySelector(`#expense-list .delete[data-id="${id}"]`);
  if (!button) throw new Error(`No Delete button for expense ${id}`);
  button.click();
}

export function emptyTracker() {
  return page(mount());
}

export function addingExpenses() {
  const app = mount();
  submit(app, { description: ' Lunch ', amount: '12.5', category: 'food' });
  submit(app, { description: 'Bus pass', amount: '30', category: 'transport' });
  return { ...page(app), cleared: app.querySelector('#description').value + app.querySelector('#amount').value };
}

export function invalidAmount() {
  const app = mount();
  submit(app, { description: 'Snack', amount: '0' });
  return page(app);
}

export function recoversAfterError() {
  const app = mount();
  submit(app, { description: '', amount: '5' });
  const first = page(app).error;
  submit(app, { description: 'Tea', amount: '3.2' });
  return { first, after: page(app) };
}

export function deletingRow() {
  const app = mount({ initial: [
    { id: 1, description: 'Lunch', cents: 1250, category: 'food' },
    { id: 2, description: 'Bus', cents: 275, category: 'transport' },
  ] });
  remove(app, 1);
  return page(app);
}

export function survivesRemount() {
  const storage = fakeStorage();
  const first = mount({ storage });
  submit(first, { description: 'Rent', amount: '900', category: 'housing' });
  submit(first, { description: 'Concert', amount: '45.99', category: 'fun' });
  remove(first, 1);
  const second = mount({ storage });
  return page(second);
}

export function corruptStorage() {
  const storage = fakeStorage({ [STORAGE_KEY]: '[{"id":1,"description":"Bad","cents":-5,"category":"food"}]' });
  return { loaded: loadLedger(storage), page: page(mount({ storage })).rows };
}

export function brokenJson() {
  return loadLedger(fakeStorage({ [STORAGE_KEY]: '{oops' }));
}

export function savesJson() {
  const storage = fakeStorage();
  saveLedger(storage, [{ id: 7, description: 'Book', cents: 1999, category: 'fun' }]);
  return JSON.parse(storage.data[STORAGE_KEY]);
}
