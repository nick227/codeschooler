import { STATUSES } from './tasks.js';

// Saving and loading. The storage object is passed in (localStorage in the
// browser, a fake in tests), so this file never touches globals.

export const STORAGE_KEY = 'task-board:v1';

export function saveTasks(storage, tasks) {
  storage.setItem(STORAGE_KEY, JSON.stringify(tasks));
}

export function loadTasks(storage, fallback) {
  const raw = storage.getItem(STORAGE_KEY);
  if (raw === null) return fallback;
  try {
    const tasks = JSON.parse(raw);
    const valid = Array.isArray(tasks) && tasks.every((task) =>
      task && Number.isInteger(task.id) && typeof task.title === 'string' && STATUSES.includes(task.status));
    return valid ? tasks : fallback;
  } catch {
    return fallback;
  }
}
