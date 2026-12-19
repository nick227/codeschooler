// TODO (milestone 3): make Store generic, so the state and every patch keep
// their types and the state cannot be changed from outside.
export class Store {
  #state: any
  #listeners: Array<(state: any) => void> = []

  constructor(initialState: any) {
    this.#state = initialState
  }

  get state(): any {
    return this.#state
  }

  subscribe(listener: (state: any) => void): () => void {
    this.#listeners.push(listener)
    return () => {
      this.#listeners = this.#listeners.filter((item) => item !== listener)
    }
  }

  update(patch: any): void {
    this.#state = { ...this.#state, ...patch }
    for (const listener of [...this.#listeners]) listener(this.#state)
  }
}
