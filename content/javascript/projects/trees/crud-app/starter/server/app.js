// The simulated REST API for the reading list. It runs in your browser via
// `virtual:server` — not Node.js; data lives in memory.
import { createServer } from 'virtual:server';
import { STATUSES, validateBook } from '../shared/books.js';
import { createBookTable, SEED_BOOKS } from './db.js';

export function createApp(books = createBookTable(SEED_BOOKS)) {
  const app = createServer();

  // Milestone 2 (Read):
  //   GET /api/books → { books } sorted by title. Optional query parameters:
  //     q      — keep books whose title or author contains it (any case)
  //     status — keep books with that status; an unknown status is
  //              400 { error: "Unknown status filter" }
  //   GET /api/books/:id → { book } or 404 { error: "Book not found" }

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
