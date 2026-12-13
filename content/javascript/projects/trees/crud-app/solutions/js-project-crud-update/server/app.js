// The simulated REST API for the reading list. It runs in your browser via
// `virtual:server` — not Node.js; data lives in memory.
import { createServer } from 'virtual:server';
import { STATUSES, validateBook } from '../shared/books.js';
import { createBookTable, SEED_BOOKS } from './db.js';

export function createApp(books = createBookTable(SEED_BOOKS)) {
  const app = createServer();

  const notFound = (res) => res.status(404).json({ error: 'Book not found' });

  app.get('/api/books', (req, res) => {
    const q = (req.query.q ?? '').trim().toLowerCase();
    const status = req.query.status ?? '';
    if (status !== '' && !STATUSES.includes(status)) {
      res.status(400).json({ error: 'Unknown status filter' });
      return;
    }
    const found = books.list()
      .filter((book) => q === '' || book.title.toLowerCase().includes(q) || book.author.toLowerCase().includes(q))
      .filter((book) => status === '' || book.status === status)
      .sort((a, b) => a.title.localeCompare(b.title));
    res.json({ books: found });
  });

  app.get('/api/books/:id', (req, res) => {
    const book = books.get(req.params.id);
    if (!book) {
      notFound(res);
      return;
    }
    res.json({ book });
  });

  app.post('/api/books', (req, res) => {
    const check = validateBook(req.body);
    if (!check.ok) {
      res.status(422).json({ error: 'Invalid book', errors: check.errors });
      return;
    }
    const book = books.insert(check.value);
    res.status(201).set('Location', `/api/books/${book.id}`).json({ book });
  });

  app.patch('/api/books/:id', (req, res) => {
    const existing = books.get(req.params.id);
    if (!existing) {
      notFound(res);
      return;
    }
    const changes = req.body ?? {};
    const merged = { title: existing.title, author: existing.author, year: existing.year, status: existing.status };
    for (const field of ['title', 'author', 'year', 'status']) {
      if (field in changes) merged[field] = changes[field];
    }
    const check = validateBook(merged);
    if (!check.ok) {
      res.status(422).json({ error: 'Invalid book', errors: check.errors });
      return;
    }
    res.json({ book: books.update(existing.id, check.value) });
  });

  app.delete('/api/books/:id', (req, res) => {
    if (!books.remove(req.params.id)) {
      notFound(res);
      return;
    }
    res.status(204).end();
  });

  return app;
}

export const app = createApp();
