// Task rules. Pure functions: they return new arrays and objects and never
// change the ones they receive.

export const STATUSES = ['todo', 'doing', 'done'];

export function tasksByStatus(tasks, status) {
  // Milestone 2: the tasks whose status equals the given status.
  return [];
}

export function nextStatus(status) {
  // Milestone 2: todo → doing → done. done stays done.
  return status;
}

export function addTask(tasks, title) {
  // Milestone 4: trim the title. Blank → { ok: false, error: "empty-title" }.
  // Otherwise { ok: true, tasks: [...tasks, { id, title, status: "todo" }] }
  // where id is one more than the largest existing id (1 for an empty board).
  return { ok: false, error: 'empty-title' };
}

export function moveTask(tasks, id) {
  // Milestone 4: return a new array where the task with this id has moved to
  // its next status. Other tasks are unchanged.
  return tasks;
}
