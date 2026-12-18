// Milestone 3: search that owns its in-flight request. The newest search wins.

export class ShipmentSearch {
  constructor({ api, store } = {}) {
    // TODO: require both collaborators and keep them private.
  }

  /** Searches for query and writes results, loading and error states to the store. */
  async search(query) {
    // TODO
  }

  /** Cancels the in-flight search. Safe to call more than once. */
  dispose() {
    // TODO
  }
}
