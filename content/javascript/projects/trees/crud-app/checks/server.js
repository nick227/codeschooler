// Server checks: every check builds a fresh table and calls the API through
// the simulated HTTP layer, the same way the page does.
import { request } from 'virtual:server';
import { createApp } from '../server/app.js';
import { createBookTable } from '../server/db.js';

// Fixed data, independent of any edits to server/db.js.
export const BOOKS = [
  { id: 'b1', title: 'Dune', author: 'Frank Herbert', year: 1965, status: 'done' },
  { id: 'b2', title: 'Beloved', author: 'Toni Morrison', year: 1987, status: 'reading' },
  { id: 'b3', title: 'Circe', author: 'Madeline Miller', year: 2018, status: 'to-read' },
];

export function fresh() {
  const books = createBookTable(BOOKS);
  return { app: createApp(books), books };
}

const titles = (response) => (response.body && Array.isArray(response.body.books) ? response.body.books.map((book) => book.title) : response.body);

export async function listBooks() {
  const { app } = fresh();
  const all = await request(app, 'GET', '/api/books');
  const search = await request(app, 'GET', '/api/books?q=MOR');
  const byStatus = await request(app, 'GET', '/api/books?status=to-read');
  const both = await request(app, 'GET', '/api/books?q=e&status=done');
  const bad = await request(app, 'GET', '/api/books?status=lost');
  return {
    all: { status: all.status, titles: titles(all) },
    search: titles(search),
    byStatus: titles(byStatus),
    both: titles(both),
    bad: { status: bad.status, body: bad.body },
  };
}

export async function getOneBook() {
  const { app } = fresh();
  const found = await request(app, 'GET', '/api/books/b2');
  const missing = await request(app, 'GET', '/api/books/b99');
  return { found: { status: found.status, body: found.body }, missing: { status: missing.status, body: missing.body } };
}

export async function createBook() {
  const { app, books } = fresh();
  const created = await request(app, 'POST', '/api/books', { title: '  Kindred ', author: 'Octavia E. Butler', year: '1979' });
  return {
    status: created.status,
    location: created.headers.location ?? null,
    body: created.body,
    stored: books.get('b4'),
  };
}

export async function createInvalidBook() {
  const { app, books } = fresh();
  const response = await request(app, 'POST', '/api/books', { title: '', author: 'Someone', year: 'soon', status: 'lost' });
  return { status: response.status, body: response.body, count: books.list().length };
}

export async function updateBook() {
  const { app, books } = fresh();
  const updated = await request(app, 'PATCH', '/api/books/b3', { status: 'reading' });
  const invalid = await request(app, 'PATCH', '/api/books/b3', { year: 1200 });
  const missing = await request(app, 'PATCH', '/api/books/b99', { status: 'done' });
  return {
    updated: { status: updated.status, body: updated.body },
    invalid: { status: invalid.status, body: invalid.body },
    missing: missing.status,
    stored: books.get('b3'),
  };
}

export async function deleteBook() {
  const { app, books } = fresh();
  const removed = await request(app, 'DELETE', '/api/books/b1');
  const again = await request(app, 'DELETE', '/api/books/b1');
  const list = await request(app, 'GET', '/api/books');
  return { removed: removed.status, again: { status: again.status, body: again.body }, remaining: titles(list), count: books.list().length };
}
