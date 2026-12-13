// An in-memory table for the simulated server. Complete.
// Reads return copies so handlers cannot change stored rows by accident.

export function createBookTable(seed = []) {
  const rows = seed.map((book) => ({ ...book }));
  let next = rows.length + 1;
  return {
    list: () => rows.map((book) => ({ ...book })),
    get(id) {
      const book = rows.find((row) => row.id === id);
      return book ? { ...book } : null;
    },
    insert(values) {
      const book = { id: `b${next}`, ...values };
      next += 1;
      rows.push(book);
      return { ...book };
    },
    update(id, values) {
      const book = rows.find((row) => row.id === id);
      if (!book) return null;
      Object.assign(book, values, { id });
      return { ...book };
    },
    remove(id) {
      const index = rows.findIndex((row) => row.id === id);
      if (index === -1) return false;
      rows.splice(index, 1);
      return true;
    },
  };
}

export const SEED_BOOKS = [
  { id: 'b1', title: 'The Pragmatic Programmer', author: 'Andrew Hunt', year: 1999, status: 'done' },
  { id: 'b2', title: 'Clean Code', author: 'Robert C. Martin', year: 2008, status: 'reading' },
  { id: 'b3', title: 'Eloquent JavaScript', author: 'Marijn Haverbeke', year: 2011, status: 'to-read' },
  { id: 'b4', title: 'Refactoring', author: 'Martin Fowler', year: 1999, status: 'to-read' },
];
