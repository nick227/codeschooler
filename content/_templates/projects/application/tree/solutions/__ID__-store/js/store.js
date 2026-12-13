// State for the app. TODO: replace this example with your project's state.

export function createStore(initialItems) {
  const items = [...initialItems];
  return {
    all: () => [...items],
    add(item) {
      items.push(item);
    },
  };
}
