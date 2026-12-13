// A tiny state container: one place owns the task list, and anything that
// cares about changes subscribes to it.

export function createTaskStore(initial = []) {
  // Milestone 1: keep the current tasks in a variable and a Set of listeners.
  //   get()                 → the current task array
  //   set(next)             → replace the tasks, then call every listener with them
  //   subscribe(listener)   → add a listener and return a function that removes it
  return {
    get: () => initial,
    set(next) {},
    subscribe(listener) {
      return () => {};
    },
  };
}
