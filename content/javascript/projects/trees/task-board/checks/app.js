// Integration checks: mount the learner's real index.html with known tasks and
// a fake storage, use the form and the Move buttons, and read the columns.
import { bodyHtml } from 'virtual:project';
import { mountBoard } from '../js/main.js';
import { renderBoard, cardLabel } from '../js/cards.js';
import { STORAGE_KEY, loadTasks, saveTasks } from '../js/persist.js';
import { addResult, moveResult } from './rules.js';

export { addResult, moveResult, cardLabel };

const START = [
  { id: 1, title: 'Plan the sprint', status: 'todo' },
  { id: 2, title: 'Design the board', status: 'doing' },
  { id: 3, title: 'Set up the repo', status: 'done' },
];

function fakeStorage(initial = {}) {
  const data = { ...initial };
  return {
    data,
    getItem: (key) => (Object.prototype.hasOwnProperty.call(data, key) ? data[key] : null),
    setItem: (key, value) => { data[key] = String(value); },
    removeItem: (key) => { delete data[key]; },
  };
}

function mount(options = {}) {
  const root = document.getElementById('preview-root');
  root.innerHTML = bodyHtml();
  const app = root.querySelector('#board-app');
  if (!app) throw new Error('index.html needs <main id="board-app">');
  mountBoard(app, { initial: START.map((task) => ({ ...task })), ...options });
  return app;
}

function snapshot(app) {
  const result = {};
  for (const column of app.querySelectorAll('section[data-status]')) {
    result[column.getAttribute('data-status')] = {
      cards: Array.from(column.querySelectorAll('.card-label')).map((label) => label.textContent.trim()),
      count: column.querySelector('.count').textContent.trim(),
    };
  }
  return result;
}

function addViaForm(app, title) {
  const input = app.querySelector('#task-title');
  input.value = title;
  input.dispatchEvent(new Event('input', { bubbles: true }));
  app.querySelector('#new-task button[type="submit"]').click();
}

function moveCard(app, id) {
  const button = app.querySelector(`.move[data-id="${id}"]`);
  if (!button) throw new Error(`No Move button for task ${id}`);
  button.click();
}

export function boardOnLoad() {
  return snapshot(mount());
}

export function doneCardsHaveNoMove() {
  const app = mount();
  return {
    done: app.querySelectorAll('section[data-status="done"] .move').length,
    todo: app.querySelectorAll('section[data-status="todo"] .move').length,
  };
}

export function renderReplaces() {
  const app = mount();
  const board = app.querySelector('.columns');
  renderBoard(board, START);
  renderBoard(board, [{ id: 9, title: 'Only', status: 'doing' }]);
  return snapshot(app);
}

export function addingTask() {
  const app = mount();
  addViaForm(app, '  Write docs ');
  const error = app.querySelector('#task-error');
  return { todo: snapshot(app).todo, input: app.querySelector('#task-title').value, errorHidden: Boolean(error.hidden) };
}

export function emptyTitle() {
  const app = mount();
  addViaForm(app, '   ');
  const error = app.querySelector('#task-error');
  return { todo: snapshot(app).todo.count, errorShown: !error.hidden && error.textContent.trim().length > 0 };
}

export function movingCards() {
  const app = mount();
  moveCard(app, 1);
  moveCard(app, 2);
  const after = snapshot(app);
  return { todo: after.todo.cards, doing: after.doing.cards, done: after.done.cards };
}

export function survivesRemount() {
  const storage = fakeStorage();
  const first = mount({ storage });
  addViaForm(first, 'Remember me');
  moveCard(first, 1);
  const second = mount({ storage });
  return snapshot(second);
}

export function corruptStorageFallsBack() {
  const storage = fakeStorage({ [STORAGE_KEY]: '{not json' });
  return snapshot(mount({ storage })).todo.cards;
}

export function wrongShapeFallsBack() {
  const storage = fakeStorage({ [STORAGE_KEY]: JSON.stringify([{ id: 1, title: 'Bad', status: 'archived' }]) });
  return loadTasks(storage, 'fallback');
}

export function savesJson() {
  const storage = fakeStorage();
  saveTasks(storage, [{ id: 5, title: 'Saved', status: 'done' }]);
  return JSON.parse(storage.data[STORAGE_KEY]);
}
