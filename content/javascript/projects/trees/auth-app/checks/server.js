// Server checks: each one builds a fresh app with its own stores, then calls
// it through the simulated HTTP layer exactly like a client would.
import { request } from 'virtual:server';
import { createApp } from '../server/app.js';
import { createUserStore, createNoteStore } from '../server/store.js';
import { createSessions } from '../server/sessions.js';
import { teachingHash } from '../server/teachingHash.js';

export const SEED_USERS = [{ name: 'Grace', email: 'grace@example.com', password: 'navy-compiler' }];
export const SEED_NOTES = [
  { id: 1, userId: 1, text: 'Grace only' },
  { id: 2, userId: 3, text: 'Someone else only' },
];

export function fresh() {
  const users = createUserStore(SEED_USERS);
  const sessions = createSessions();
  const app = createApp({ users, notes: createNoteStore(SEED_NOTES), sessions });
  return { app, users, sessions };
}

const ADA = { name: '  Ada  ', email: ' Ada@Example.com ', password: 'analytical-engine' };

export async function registerValid() {
  const { app, users } = fresh();
  const response = await request(app, 'POST', '/api/register', ADA);
  const stored = users.findByEmail('ada@example.com');
  return {
    status: response.status,
    body: response.body,
    storedHash: stored ? stored.passwordHash === teachingHash('analytical-engine') : false,
    plainTextStored: stored ? JSON.stringify(stored).includes('analytical-engine') : null,
  };
}

export async function registerInvalid() {
  const { app, users } = fresh();
  const response = await request(app, 'POST', '/api/register', { name: '', email: 'nope', password: 'short' });
  return { status: response.status, body: response.body, users: users.count() };
}

export async function registerDuplicate() {
  const { app } = fresh();
  const response = await request(app, 'POST', '/api/register', { name: 'Another Grace', email: 'GRACE@example.com', password: 'something-long' });
  return { status: response.status, body: response.body };
}

export function sessionLifecycle() {
  const sessions = createSessions();
  const first = sessions.create(7);
  const second = sessions.create(9);
  const before = [sessions.userFor(first), sessions.userFor(second)];
  sessions.destroy(first);
  return { tokens: [first, second], before, after: [sessions.userFor(first), sessions.userFor(second)], unknown: sessions.userFor('session-99') };
}

export async function loginResults() {
  const { app } = fresh();
  const good = await request(app, 'POST', '/api/login', { email: ' Grace@Example.com', password: 'navy-compiler' });
  const wrongPassword = await request(app, 'POST', '/api/login', { email: 'grace@example.com', password: 'nope-nope-nope' });
  const unknownEmail = await request(app, 'POST', '/api/login', { email: 'nobody@example.com', password: 'navy-compiler' });
  return {
    good: { status: good.status, body: good.body },
    wrongPassword: { status: wrongPassword.status, body: wrongPassword.body },
    unknownEmail: { status: unknownEmail.status, body: unknownEmail.body },
  };
}

export async function registerThenLogin() {
  const { app } = fresh();
  await request(app, 'POST', '/api/register', ADA);
  const login = await request(app, 'POST', '/api/login', { email: 'ada@example.com', password: 'analytical-engine' });
  return { status: login.status, user: login.body && login.body.user };
}

const bearer = (token) => ({ authorization: `Bearer ${token}` });

export async function protectedRoutes() {
  const { app } = fresh();
  const anonymous = await request(app, 'GET', '/api/notes');
  const forged = await request(app, 'GET', '/api/notes', undefined, bearer('session-42'));
  const login = await request(app, 'POST', '/api/login', { email: 'grace@example.com', password: 'navy-compiler' });
  const token = login.body.token;
  const notes = await request(app, 'GET', '/api/notes', undefined, bearer(token));
  const me = await request(app, 'GET', '/api/me', undefined, bearer(token));
  return {
    anonymous: { status: anonymous.status, body: anonymous.body },
    forged: forged.status,
    notes: { status: notes.status, body: notes.body },
    me: me.body,
  };
}

export async function logoutEndsSession() {
  const { app } = fresh();
  const login = await request(app, 'POST', '/api/login', { email: 'grace@example.com', password: 'navy-compiler' });
  const token = login.body.token;
  const logout = await request(app, 'POST', '/api/logout', undefined, bearer(token));
  const after = await request(app, 'GET', '/api/notes', undefined, bearer(token));
  return { logout: logout.status, after: after.status };
}
