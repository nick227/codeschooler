// Full-stack checks: the learner's page talks to the learner's server through
// the simulated fetch. Each check connects a fresh server.
import { bodyHtml } from 'virtual:project';
import { connect } from 'virtual:server';
import { mountAuth } from '../client/main.js';
import { fresh, protectedRoutes, logoutEndsSession } from './server.js';

export { protectedRoutes, logoutEndsSession };

async function settle() {
  for (let i = 0; i < 80; i += 1) await Promise.resolve();
}

function start() {
  const server = fresh();
  connect(server.app, { log: false });
  const root = document.getElementById('preview-root');
  root.innerHTML = bodyHtml();
  const app = root.querySelector('#auth-app');
  if (!app) throw new Error('index.html needs <main id="auth-app">');
  mountAuth(app);
  return { app, server };
}

function set(app, selector, text) {
  const input = app.querySelector(selector);
  if (!input) throw new Error('index.html is missing ' + selector);
  input.value = text;
}

async function submit(app, formSelector) {
  app.querySelector(`${formSelector} button[type="submit"]`).click();
  await settle();
}

function view(app) {
  const message = app.querySelector('#auth-message');
  return {
    view: app.getAttribute('data-view'),
    message: message.textContent.trim(),
    isError: message.classList.contains('is-error'),
    name: app.querySelector('#user-name').textContent.trim(),
    notes: Array.from(app.querySelectorAll('#notes li')).map((item) => item.textContent.trim()),
    notesMessage: app.querySelector('#notes-message').textContent.trim(),
  };
}

async function login(app, email, password) {
  set(app, '#login-email', email);
  set(app, '#login-password', password);
  await submit(app, '#login-form');
}

export async function signInShowsNotes() {
  const { app } = start();
  await login(app, 'grace@example.com', 'navy-compiler');
  return { ...view(app), passwordCleared: app.querySelector('#login-password').value === '' };
}

export async function wrongPasswordStaysOut() {
  const { app } = start();
  await login(app, 'grace@example.com', 'wrong-password');
  return view(app);
}

export async function registerValidatesFirst() {
  const { app, server } = start();
  set(app, '#register-name', '');
  set(app, '#register-email', 'not-an-email');
  set(app, '#register-password', 'short');
  await submit(app, '#register-form');
  return { ...view(app), users: server.users.count() };
}

export async function registerThenSignIn() {
  const { app } = start();
  set(app, '#register-name', 'Ada');
  set(app, '#register-email', 'ada@example.com');
  set(app, '#register-password', 'analytical-engine');
  await submit(app, '#register-form');
  const afterRegister = view(app).message;
  await login(app, 'ada@example.com', 'analytical-engine');
  return { afterRegister, after: view(app) };
}

export async function duplicateEmailExplained() {
  const { app } = start();
  set(app, '#register-name', 'Grace again');
  set(app, '#register-email', 'grace@example.com');
  set(app, '#register-password', 'long-enough-password');
  await submit(app, '#register-form');
  return view(app);
}

export async function signOut() {
  const { app, server } = start();
  await login(app, 'grace@example.com', 'navy-compiler');
  app.querySelector('#logout').click();
  await settle();
  return { ...view(app), sessionForgotten: server.sessions.userFor('session-1') === null };
}

export async function expiredSessionSignsOut() {
  const { app, server } = start();
  await login(app, 'grace@example.com', 'navy-compiler');
  server.sessions.destroy('session-1');
  app.querySelector('#reload-notes').click();
  await settle();
  return view(app);
}
