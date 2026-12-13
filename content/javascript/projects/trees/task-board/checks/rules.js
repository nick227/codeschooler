// Pure checks for the store and task rules (no DOM).
import { createTaskStore } from '../js/store.js';
import { tasksByStatus, nextStatus, addTask, moveTask } from '../js/tasks.js';

export { nextStatus };

export const SAMPLE = [
  { id: 1, title: 'Plan', status: 'todo' },
  { id: 2, title: 'Build', status: 'doing' },
  { id: 4, title: 'Test', status: 'doing' },
];

export function storeRoundTrip() {
  const store = createTaskStore([{ id: 1, title: 'A', status: 'todo' }]);
  const before = store.get().length;
  store.set([{ id: 2, title: 'B', status: 'todo' }, { id: 3, title: 'C', status: 'done' }]);
  return { before, after: store.get().map((task) => task.id) };
}

export function storeNotifies() {
  const store = createTaskStore([]);
  const seen = [];
  store.subscribe((tasks) => seen.push(tasks.length));
  store.subscribe((tasks) => seen.push(tasks.length * 10));
  store.set([{ id: 1, title: 'A', status: 'todo' }]);
  return seen;
}

export function unsubscribeStops() {
  const store = createTaskStore([]);
  let calls = 0;
  const unsubscribe = store.subscribe(() => { calls += 1; });
  store.set([]);
  unsubscribe();
  store.set([]);
  return calls;
}

export function idsWithStatus(status) {
  return tasksByStatus(SAMPLE, status).map((task) => task.id);
}

export function addResult(title) {
  const result = addTask(SAMPLE, title);
  return result.ok ? { ok: true, added: result.tasks[result.tasks.length - 1], length: result.tasks.length, inputLength: SAMPLE.length } : result;
}

export function addToEmpty() {
  const result = addTask([], 'First');
  return result.ok ? result.tasks : result;
}

export function moveResult(id) {
  const moved = moveTask(SAMPLE, id);
  return {
    statuses: moved.map((task) => task.status),
    original: SAMPLE.map((task) => task.status),
    sameArray: moved === SAMPLE,
  };
}
