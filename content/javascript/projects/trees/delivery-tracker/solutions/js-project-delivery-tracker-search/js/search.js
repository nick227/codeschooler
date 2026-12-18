// Milestone 3: a search that keeps one request at a time and cancels the previous one.

export class ShipmentSearch {
  #api;
  #store;
  #controller = null;
  #disposed = false;

  constructor({ api, store } = {}) {
    if (!api) throw new TypeError('ShipmentSearch needs an api');
    if (!store) throw new TypeError('ShipmentSearch needs a store');
    this.#api = api;
    this.#store = store;
  }

  /** Searches for query and writes results, loading and error states to the store. */
  async search(query) {
    if (this.#disposed) return;
    this.#controller?.abort();
    const text = String(query).trim();
    if (!text) {
      this.#controller = null;
      this.#store.update({ query: '', results: [], status: 'idle', error: '' });
      return;
    }
    const controller = new AbortController();
    this.#controller = controller;
    this.#store.update({ query: text, status: 'loading', error: '' });
    try {
      const results = await this.#api.search(text, { signal: controller.signal });
      // The api may ignore the signal, so check this is still the current search.
      if (controller !== this.#controller) return;
      this.#store.update({ results, status: 'ready' });
    } catch (error) {
      if (error.name === 'AbortError' || controller !== this.#controller) return;
      this.#store.update({ results: [], status: 'error', error: error.message });
    }
  }

  /** Cancels the search in progress. Safe to call more than once. */
  dispose() {
    if (this.#disposed) return;
    this.#disposed = true;
    this.#controller?.abort();
    this.#controller = null;
  }
}
