// The simulated backend for the members area. It runs inside your browser via
// `virtual:server` — not Node.js, no real network, nothing saved to disk.
import { createServer } from 'virtual:server';
import { normalizeEmail, validateRegistration } from '../shared/rules.js';
import { teachingHash } from './teachingHash.js';
import { createUserStore, createNoteStore, DEMO_USERS, DEMO_NOTES } from './store.js';
import { createSessions } from './sessions.js';

// Never send a password hash to the client.
function publicUser(user) {
  return { id: user.id, name: user.name, email: user.email };
}

export function createApp({
  users = createUserStore(DEMO_USERS),
  notes = createNoteStore(DEMO_NOTES),
  sessions = createSessions(),
} = {}) {
  const app = createServer();

  app.post('/api/register', (req, res) => {
    const input = req.body ?? {};
    const check = validateRegistration(input);
    if (!check.ok) {
      res.status(422).json({ error: 'Invalid registration', errors: check.errors });
      return;
    }
    const email = normalizeEmail(input.email);
    if (users.findByEmail(email)) {
      res.status(409).json({ error: 'That email is already registered' });
      return;
    }
    const user = users.insert({ name: input.name.trim(), email, passwordHash: teachingHash(input.password) });
    res.status(201).json({ user: publicUser(user) });
  });

  app.post('/api/login', (req, res) => {
    const input = req.body ?? {};
    const user = users.findByEmail(normalizeEmail(input.email));
    // The same answer for "no such email" and "wrong password", so the API
    // never confirms which emails have accounts.
    if (!user || typeof input.password !== 'string' || teachingHash(input.password) !== user.passwordHash) {
      res.status(401).json({ error: 'Invalid email or password' });
      return;
    }
    res.json({ token: sessions.create(user.id), user: publicUser(user) });
  });

  // Milestone 4: a requireAuth middleware that reads "Authorization: Bearer <token>",
  //   replies 401 { error: "Sign in required" } when the token is missing or
  //   unknown, and otherwise sets req.user and calls next().
  //   GET /api/me      (protected) → { user: publicUser(req.user) }
  //   GET /api/notes   (protected) → { notes } for req.user only
  //   POST /api/logout (protected) → forget the token and reply 204

  return app;
}

export const app = createApp();
