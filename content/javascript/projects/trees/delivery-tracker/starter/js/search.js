// Milestone 3: a search that keeps one request at a time and cancels the previous one.

export class ShipmentSearch {
  constructor({ api, store } = {}) {
    // TODO: require both dependencies and keep them in private fields.
  }

  /** Searches for query and writes results, loading and error states to the store. */
  async search(query) {
    // TODO: abort the previous request, then search with a new AbortController.
  }

  /** Cancels the search in progress. Safe to call more than once. */
  dispose() {
    // TODO: abort the request in progress.
  }
}
