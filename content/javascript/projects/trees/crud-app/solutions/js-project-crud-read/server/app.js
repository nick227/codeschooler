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

  // Milestone 3 (Create):
  //   POST /api/books → validate; 422 { error: "Invalid book", errors } or
  //   201 { book } with a Location header of /api/books/<id>

  // Milestone 4 (Update, Delete):
  //   PATCH /api/books/:id → merge title/author/year/status from the body into
  //   the stored book, validate the result, then 200 { book }; 404 / 422 as above
  //   DELETE /api/books/:id → 204, or 404 { error: "Book not found" }

  return app;
}

export const app = createApp();
