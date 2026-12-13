// State checks (no DOM).
import { createStore } from '../js/store.js';

export function storeFlow() {
  const store = createStore(['a']);
  store.add('b');
  return store.all();
}

export function storeIsPrivate() {
  const seed = ['a'];
  const store = createStore(seed);
  seed.push('changed outside');
  store.all().push('changed by caller');
  return store.all();
}
