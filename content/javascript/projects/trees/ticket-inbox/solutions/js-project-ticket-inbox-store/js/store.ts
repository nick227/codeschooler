/** Holds one piece of state and tells subscribers about every change. */
export class Store<S extends object> {
  #state: Readonly<S>
  #listeners: Array<(state: Readonly<S>) => void> = []

  constructor(initialState: S) {
    this.#state = Object.freeze({ ...initialState })
  }

  get state(): Readonly<S> {
    return this.#state
  }

  subscribe(listener: (state: Readonly<S>) => void): () => void {
    this.#listeners.push(listener)
    return () => {
      this.#listeners = this.#listeners.filter((item) => item !== listener)
    }
  }

  update(patch: Partial<S>): void {
    this.#state = Object.freeze({ ...this.#state, ...patch })
    for (const listener of [...this.#listeners]) listener(this.#state)
  }
}
