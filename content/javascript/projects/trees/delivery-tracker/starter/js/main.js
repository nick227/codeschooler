// The composition root: the only file that creates the real dependencies and connects them.
import { ShipmentApi } from './api-client.js';
import { TrackerStore } from './store.js';
import { ShipmentSearch } from './search.js';
import { ShipmentPanel } from './detail-panel.js';
import { renderResults } from './view.js';

export const INITIAL_STATE = { query: '', results: [], status: 'idle', error: '', selectedId: null };

/** Mounts the tracker in root. Returns handles for the page and for tests. */
export function createApp(root, { api, scheduler } = {}) {
  if (!api) throw new TypeError('createApp needs an api');
  if (!scheduler) throw new TypeError('createApp needs a scheduler');

  const store = new TrackerStore(INITIAL_STATE);
  const search = new ShipmentSearch({ api, store });
  const controller = new AbortController();
  const { signal } = controller;
  const input = root.querySelector('#search-input');
  const results = root.querySelector('#results');
  const detail = root.querySelector('#detail');
  let panel = null;

  const unsubscribe = store.subscribe((state) => renderResults(root, state));
  input.addEventListener('input', () => search.search(input.value), { signal });
  results.addEventListener('click', (event) => {
    const button = event.target.closest('[data-id]');
    if (button) select(button.dataset.id);
  }, { signal });

  function select(id) {
    // TODO (milestone 4): the previous panel is never disposed, so its
    // buttons and refreshes keep running.
    panel = new ShipmentPanel(detail, { api, scheduler, shipmentId: id, onClose: close });
    store.update({ selectedId: id });
    panel.start();
  }

  function close() {
    panel?.dispose();
    panel = null;
    store.update({ selectedId: null });
  }

  renderResults(root, store.state);

  return {
    store,
    select,
    close,
    dispose() {
      // TODO (milestone 4): this removes the page listeners but leaves the
      // store subscription, the search and the panel running.
      controller.abort();
    },
  };
}

/** Real timers for the preview. Tests pass a fake scheduler instead. */
const browserScheduler = {
  every(ms, task) {
    const id = setInterval(task, ms);
    return () => clearInterval(id);
  },
};

if (typeof document !== 'undefined') {
  const root = document.querySelector('#tracker-app');
  // Wrap fetch: calling the browser's fetch as a method of another object throws.
  if (root) createApp(root, { api: new ShipmentApi({ fetch: (url, init) => fetch(url, init) }), scheduler: browserScheduler });
}
