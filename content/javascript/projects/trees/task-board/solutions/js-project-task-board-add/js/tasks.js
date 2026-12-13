// Task rules. Pure functions: they return new arrays and objects and never
// change the ones they receive.

export const STATUSES = ['todo', 'doing', 'done'];

export function tasksByStatus(tasks, status) {
  return tasks.filter((task) => task.status === status);
}

export function nextStatus(status) {
  const index = STATUSES.indexOf(status);
  if (index === -1) return status;
  return STATUSES[Math.min(index + 1, STATUSES.length - 1)];
}

export function addTask(tasks, title) {
  const clean = String(title ?? '').trim();
  if (clean === '') return { ok: false, error: 'empty-title' };
  const id = tasks.reduce((max, task) => Math.max(max, task.id), 0) + 1;
  return { ok: true, tasks: [...tasks, { id, title: clean, status: 'todo' }] };
}

export function moveTask(tasks, id) {
  return tasks.map((task) => (task.id === id ? { ...task, status: nextStatus(task.status) } : task));
}
