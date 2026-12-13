import { SEED_TASKS } from './seed.js';
import { createTaskStore } from './store.js';
import { addTask, moveTask } from './tasks.js';
import { renderBoard } from './cards.js';
import { loadTasks, saveTasks } from './persist.js';

// Connects the store, the rules and the page.
export function mountBoard(app, { storage = null, initial = SEED_TASKS } = {}) {
  const board = app.querySelector('.columns');
  const form = app.querySelector('#new-task');
  const input = app.querySelector('#task-title');
  const error = app.querySelector('#task-error');

  // Milestone 5: start from loadTasks(storage, initial) when storage is given,
  // and save every change with saveTasks.
  const store = createTaskStore(initial);
  store.subscribe((tasks) => renderBoard(board, tasks));

  // Milestone 4: on submit, add the task (or show the error in #task-error),
  // clear the input on success. On a click inside the board, if a .move button
  // was clicked, move that task.

  renderBoard(board, store.get());
  return store;
}

const app = document.getElementById('board-app');
if (app) mountBoard(app, { storage: globalThis.localStorage });
