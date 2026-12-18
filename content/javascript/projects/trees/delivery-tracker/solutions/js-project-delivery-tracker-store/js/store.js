// Milestone 2: the one object that holds and changes the search state.

export class TrackerStore {
  #state;
  #listeners = [];

  constructor(initialState) {
    this.#state = Object.freeze({ ...initialState });
  }

  /** The current state: a frozen snapshot. */
  get state() {
    return this.#state;
  }

  /** Calls listener(state) after every change. Returns a function that unsubscribes. */
  subscribe(listener) {
    if (typeof listener !== 'function') throw new TypeError('subscribe needs a function');
    // One entry per subscription, so subscribing the same function twice
    // creates two independent subscriptions.
    const entry = { listener };
    this.#listeners.push(entry);
    return () => {
      const index = this.#listeners.indexOf(entry);
      if (index !== -1) this.#listeners.splice(index, 1);
    };
  }

  /** Merges patch into the state and notifies listeners, only if a value changed. */
  update(patch) {
    const changed = Object.keys(patch).some((key) => !Object.is(this.#state[key], patch[key]));
    if (!changed) return;
    this.#state = Object.freeze({ ...this.#state, ...patch });
    // Loop over a copy: a listener that unsubscribes must not make the loop skip another.
    for (const { listener } of [...this.#listeners]) listener(this.#state);
  }
}
