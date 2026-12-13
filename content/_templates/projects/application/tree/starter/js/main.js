import { createStore } from './store.js';
import { render } from './view.js';

// Wires state to the page. Checks call mountApp with their own sample data.
export function mountApp(app, items) {
  const store = createStore(items);
  render(app, store.all());
  return store;
}

const app = document.getElementById('app');
if (app) mountApp(app, ['First example item', 'Second example item']);
