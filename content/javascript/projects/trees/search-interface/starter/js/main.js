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

  // Milestone 4: update state.query when #search changes (input event) and
  // state.activeOnly when #active-only changes, then call update().

  update();
}

const app = document.getElementById('search-app');
if (app) mountSearch(app);
