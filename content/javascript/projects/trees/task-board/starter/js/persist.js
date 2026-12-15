import { STATUSES } from './tasks.js';

// Saving and loading. The storage object is passed in (localStorage in the
// browser, a fake in tests), so this file never touches globals.

export const STORAGE_KEY = 'task-board:v1';

export function saveTasks(storage, tasks) {
  // Store the tasks as JSON under STORAGE_KEY.
}

export function loadTasks(storage, fallback) {
  // Read and parse STORAGE_KEY. Return fallback when nothing is
  // saved, the JSON is broken, or it is not an array of { id, title, status }
  // with a known status.
  return fallback;
}
