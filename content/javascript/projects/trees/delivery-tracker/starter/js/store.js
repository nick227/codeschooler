// Milestone 2: the single owner of application state.

export class TrackerStore {
  // TODO: private state and a private list of listeners.

  constructor(initialState) {
    // TODO: keep a frozen copy of initialState.
  }

  /** The current state: a frozen snapshot. */
  get state() {
    return {};
  }

  /** Calls listener(state) after every change. Returns a function that unsubscribes. */
  subscribe(listener) {
    return () => {};
  }

  /** Merges patch into the state and notifies listeners, only if a value changed. */
  update(patch) {
    // TODO
  }
}
