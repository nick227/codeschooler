import { teachingHash } from './teachingHash.js';

// In-memory users and notes for the simulated server. Complete.
// Users are stored with a passwordHash — the plain password is never kept.

export function createUserStore(seedUsers = []) {
  const users = [];
  let nextId = 1;
  const store = {
    insert({ name, email, passwordHash }) {
      const user = { id: nextId, name, email, passwordHash };
      nextId += 1;
      users.push(user);
      return { ...user };
    },
    findByEmail(email) {
      const user = users.find((item) => item.email === email);
      return user ? { ...user } : null;
    },
    findById(id) {
      const user = users.find((item) => item.id === id);
      return user ? { ...user } : null;
    },
    count: () => users.length,
  };
  for (const seed of seedUsers) {
    store.insert({ name: seed.name, email: seed.email, passwordHash: teachingHash(seed.password) });
  }
  return store;
}

export function createNoteStore(seedNotes = []) {
  const notes = seedNotes.map((note) => ({ ...note }));
  return {
    forUser: (userId) => notes.filter((note) => note.userId === userId).map((note) => ({ id: note.id, text: note.text })),
  };
}

// The demo account's details are fictional and printed on the sign-in form.
export const DEMO_USERS = [{ name: 'Demo Learner', email: 'demo@example.com', password: 'practice-only' }];
export const DEMO_NOTES = [
  { id: 1, userId: 1, text: 'A session token is just a value the server remembers for you.' },
  { id: 2, userId: 1, text: 'Every protected route checks the token before answering.' },
];
