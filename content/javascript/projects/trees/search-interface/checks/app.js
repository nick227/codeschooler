// Integration checks: mount the learner's real index.html with a fixed list,
// type into the search box, toggle the checkbox, and read the page.
import { bodyHtml } from 'virtual:project';
import { mountSearch } from '../js/main.js';
import { renderResults } from '../js/view.js';
import { SAMPLE, searchIds, labelFor } from './rules.js';

export { searchIds, labelFor };

function mount() {
  const root = document.getElementById('preview-root');
  root.innerHTML = bodyHtml();
  const app = root.querySelector('#search-app');
  if (!app) throw new Error('index.html needs <main id="search-app">');
  mountSearch(app, SAMPLE);
  return app;
}

function shown(app) {
  const empty = app.querySelector('#empty');
  return {
    results: Array.from(app.querySelectorAll('#results li')).map((item) => item.textContent.trim()),
    count: app.querySelector('#result-count').textContent.trim(),
    empty: empty && !empty.hidden ? empty.textContent.trim() : '',
  };
}

function type(app, text) {
  const input = app.querySelector('#search');
  input.value = text;
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

function toggleActive(app) {
  app.querySelector('#active-only').click();
}

export function initialResults() {
  return shown(mount()).results;
}

export function renderTwice() {
  const list = document.createElement('ul');
  renderResults(list, ['a', 'b']);
  renderResults(list, ['c']);
  return Array.from(list.querySelectorAll('li')).map((item) => item.textContent);
}

export function typingFilters() {
  const app = mount();
  type(app, '  ENGINEER ');
  return shown(app);
}

export function activeOnlyFilters() {
  const app = mount();
  toggleActive(app);
  return shown(app);
}

export function combinedFilters() {
  const app = mount();
  type(app, 'a');
  toggleActive(app);
  return shown(app).results;
}

export function noMatches() {
  const app = mount();
  type(app, 'zz');
  return shown(app);
}

export function clearingShowsAll() {
  const app = mount();
  type(app, 'zz');
  type(app, '');
  return shown(app);
}
