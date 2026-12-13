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

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const result = addTask(store.get(), input.value);
    if (!result.ok) {
      error.textContent = 'Give the task a title first.';
      error.hidden = false;
      return;
    }
    error.hidden = true;
    input.value = '';
    store.set(result.tasks);
  });

  board.addEventListener('click', (event) => {
    const button = event.target.closest('.move');
    if (!button) return;
    store.set(moveTask(store.get(), Number(button.dataset.id)));
  });

  renderBoard(board, store.get());
  return store;
}

const app = document.getElementById('board-app');
if (app) mountBoard(app, { storage: globalThis.localStorage });
