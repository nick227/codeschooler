// Prebuilt Document Inspector UI. Learners implement matcher.js, collection.js, and database.js.
import { createDatabase } from './database.js';

export function mountDbInspector(root) {
  const db = createDatabase();
  db.collection('users', [
    { _id: 'u1', name: 'Ada Lovelace', role: 'engineer', age: 32, address: { city: 'Seattle' } },
    { _id: 'u2', name: 'Grace Hopper', role: 'architect', age: 38, address: { city: 'Boston' } },
    { _id: 'u3', name: 'Linus Park', role: 'engineer', age: 27, address: { city: 'Seattle' } },
  ]);
  db.collection('orders', [
    { _id: 'o1', userId: 'u1', totalCents: 4900, status: 'paid' },
    { _id: 'o2', userId: 'u3', totalCents: 1800, status: 'shipped' },
    { _id: 'o3', userId: 'u2', totalCents: 9500, status: 'pending' },
  ]);

  const form = root.querySelector('#query-form');
  const colEl = root.querySelector('#col-select');
  const queryEl = root.querySelector('#query-input');
  const projEl = root.querySelector('#proj-input');
  const outEl = root.querySelector('#db-output');
  const titleEl = root.querySelector('#result-title');

  function runCurrent() {
    try {
      const query = JSON.parse(queryEl.value || '{}');
      const projection = JSON.parse(projEl.value || '{}');
      const rows = db.collection(colEl.value).find(query, { projection });
      titleEl.textContent = `Results (${rows.length})`;
      outEl.textContent = JSON.stringify(rows, null, 2);
    } catch (err) {
      titleEl.textContent = 'Query Error';
      outEl.textContent = err instanceof Error ? err.message : String(err);
    }
  }

  root.querySelectorAll('.preset-btn[data-col]').forEach((btn) => {
    btn.addEventListener('click', () => {
      colEl.value = btn.dataset.col;
      queryEl.value = btn.dataset.query;
      projEl.value = btn.dataset.proj;
      runCurrent();
    });
  });

  root.querySelector('#btn-lookup')?.addEventListener('click', () => {
    const orders = db.collection('orders').find({});
    const joined = db.lookup(orders, { from: 'users', localField: 'userId', foreignField: '_id', as: 'customer' });
    titleEl.textContent = `Joined Orders + Users (${joined.length})`;
    outEl.textContent = JSON.stringify(joined, null, 2);
  });

  form?.addEventListener('submit', (e) => {
    e.preventDefault();
    runCurrent();
  });

  runCurrent();
}

if (typeof document !== 'undefined') {
  const app = document.querySelector('#db-app');
  if (app) mountDbInspector(app);
}
