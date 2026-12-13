import people from '../data/people.json';
import { searchResults } from './filters.js';
import { itemLabels } from './format.js';
import { renderResults, renderCount, renderEmpty } from './view.js';

// Holds the search state and re-renders whenever it changes.
export function mountSearch(app, records = people) {
  const list = app.querySelector('#results');
  const count = app.querySelector('#result-count');
  const empty = app.querySelector('#empty');
  const state = { query: '', activeOnly: false };

  function update() {
    const matches = searchResults(records, state);
    renderResults(list, itemLabels(matches));
    renderCount(count, matches.length, records.length);
    renderEmpty(empty, matches.length === 0 ? state.query : '');
  }

  app.querySelector('#search').addEventListener('input', (event) => {
    state.query = event.target.value;
    update();
  });
  app.querySelector('#active-only').addEventListener('change', (event) => {
    state.activeOnly = event.target.checked;
    update();
  });

  update();
}

const app = document.getElementById('search-app');
if (app) mountSearch(app);
