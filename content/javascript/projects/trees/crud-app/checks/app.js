// Full-stack checks: the learner's page drives the learner's API through the
// simulated fetch. Each check connects a fresh server.
import { bodyHtml } from 'virtual:project';
import { connect } from 'virtual:server';
import { mountLibrary } from '../client/main.js';
import { fresh, updateBook, deleteBook } from './server.js';

export { updateBook, deleteBook };

async function settle() {
  for (let i = 0; i < 80; i += 1) await Promise.resolve();
}

async function start() {
  const server = fresh();
  connect(server.app, { log: false });
  const root = document.getElementById('preview-root');
  root.innerHTML = bodyHtml();
  const app = root.querySelector('#library-app');
  if (!app) throw new Error('index.html needs <main id="library-app">');
  mountLibrary(app);
  await settle();
  return { app, server };
}

function snapshot(app) {
  const message = app.querySelector('#form-message');
  return {
    books: Array.from(app.querySelectorAll('#books .book-label')).map((label) => label.textContent.trim()),
    status: app.querySelector('#list-status').textContent.trim(),
    message: message.textContent.trim(),
    isError: message.classList.contains('is-error'),
    mode: app.querySelector('#save-book').textContent.trim(),
  };
}

function type(app, selector, value, eventName = 'input') {
  const field = app.querySelector(selector);
  if (!field) throw new Error('index.html is missing ' + selector);
  field.value = value;
  field.dispatchEvent(new Event(eventName, { bubbles: true }));
}

async function save(app) {
  app.querySelector('#save-book').click();
  await settle();
}

function button(app, kind, title) {
  const label = `${kind === 'edit' ? 'Edit' : 'Delete'} ${title}`;
  const found = Array.from(app.querySelectorAll(`#books button.${kind}`)).find((item) => item.getAttribute('aria-label') === label);
  if (!found) throw new Error(`No ${kind} button for ${title}`);
  return found;
}

export async function listsAndSearches() {
  const { app } = await start();
  const initial = snapshot(app);
  type(app, '#search', 'mor');
  await settle();
  const searched = snapshot(app);
  type(app, '#search', '');
  type(app, '#status-filter', 'done', 'change');
  await settle();
  return { initial: initial.books, searched: { books: searched.books, status: searched.status }, filtered: snapshot(app).books };
}

export async function addsBook() {
  const { app, server } = await start();
  type(app, '#book-title', 'Kindred');
  type(app, '#book-author', 'Octavia E. Butler');
  type(app, '#book-year', '1979');
  await save(app);
  return { ...snapshot(app), stored: server.books.list().length, titleCleared: app.querySelector('#book-title').value === '' };
}

export async function explainsInvalidBook() {
  const { app, server } = await start();
  type(app, '#book-title', '');
  type(app, '#book-author', '');
  type(app, '#book-year', 'soon');
  await save(app);
  return { message: snapshot(app).message, isError: snapshot(app).isError, stored: server.books.list().length };
}

export async function editsBook() {
  const { app, server } = await start();
  button(app, 'edit', 'Circe').click();
  await settle();
  const editing = { mode: snapshot(app).mode, title: app.querySelector('#book-title').value, year: app.querySelector('#book-year').value };
  type(app, '#book-status', 'done', 'change');
  await save(app);
  return { editing, after: snapshot(app), stored: server.books.get('b3').status };
}

export async function cancelsEdit() {
  const { app } = await start();
  button(app, 'edit', 'Dune').click();
  await settle();
  app.querySelector('#cancel-edit').click();
  await settle();
  return { mode: snapshot(app).mode, title: app.querySelector('#book-title').value, cancelHidden: app.querySelector('#cancel-edit').hidden };
}

export async function deletesAfterConfirm() {
  const { app, server } = await start();
  button(app, 'delete', 'Dune').click();
  await settle();
  const asked = { label: button(app, 'delete', 'Dune').textContent.trim(), stored: server.books.list().length };
  button(app, 'delete', 'Dune').click();
  await settle();
  return { asked, after: snapshot(app), stored: server.books.list().length };
}
