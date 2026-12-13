// Page checks: mount the learner's index.html body and app with fixed data.
import { bodyHtml } from 'virtual:project';
import { mountApp } from '../js/main.js';

function mount(items) {
  const root = document.getElementById('preview-root');
  root.innerHTML = bodyHtml();
  const app = root.querySelector('#app');
  if (!app) throw new Error('index.html needs <main id="app">');
  mountApp(app, items);
  return app;
}

function read(app) {
  return {
    items: Array.from(app.querySelectorAll('#items li')).map((item) => item.textContent),
    summary: app.querySelector('#summary').textContent,
  };
}

export function rendersItems() {
  return read(mount(['Milk', 'Bread']));
}

export function rendersEmpty() {
  return read(mount([]));
}
