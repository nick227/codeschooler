import { requestJson } from './api.js';
import { validateRegistration } from '../shared/rules.js';
import { showMessage, showSignedOut, showSignedIn, showNotes, REGISTRATION_MESSAGES } from './view.js';

// The client keeps the session token in memory only (a variable), so it is
// gone when the page reloads. Real apps choose carefully between memory,
// cookies and storage; this simulation keeps it simple.
export function mountAuth(app) {
  let token = null;
  const value = (selector) => app.querySelector(selector).value;

  // Milestone 5: wire the page.
  //   Register form: check validateRegistration first (show the
  //   REGISTRATION_MESSAGES for failing fields, joined with " "), then POST
  //   /api/register. 201 → "Account created. You can sign in now."; otherwise
  //   show the server's error.
  //   Login form: POST /api/login. On success keep the token, clear the
  //   password field, show the signed-in view and load notes. On failure show
  //   the server's error.
  //   loadNotes() (also run by the Reload notes button): GET /api/notes with
  //   the token. A 401 means the session
  //   ended: forget the token, show the signed-out view and the message
  //   "Your session has ended. Please sign in again."
  //   Sign out: POST /api/logout with the token, forget it, show the
  //   signed-out view and "You have signed out."

  async function loadNotes() {
    const result = await requestJson('GET', '/api/notes', { token });
    if (result.status === 401) {
      token = null;
      showSignedOut(app);
      showMessage(app, 'Your session has ended. Please sign in again.', true);
      return;
    }
    if (result.ok) showNotes(app, result.data.notes);
  }

  app.querySelector('#register-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const input = { name: value('#register-name'), email: value('#register-email'), password: value('#register-password') };
    const check = validateRegistration(input);
    if (!check.ok) {
      const text = Object.keys(REGISTRATION_MESSAGES).filter((field) => check.errors[field]).map((field) => REGISTRATION_MESSAGES[field]).join(' ');
      showMessage(app, text, true);
      return;
    }
    const result = await requestJson('POST', '/api/register', { body: input });
    if (!result.ok) {
      showMessage(app, result.error, true);
      return;
    }
    app.querySelector('#register-password').value = '';
    showMessage(app, 'Account created. You can sign in now.');
  });

  app.querySelector('#login-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const result = await requestJson('POST', '/api/login', { body: { email: value('#login-email'), password: value('#login-password') } });
    app.querySelector('#login-password').value = '';
    if (!result.ok) {
      showMessage(app, result.error, true);
      return;
    }
    token = result.data.token;
    showSignedIn(app, result.data.user);
    showMessage(app, '');
    await loadNotes();
  });

  app.querySelector('#reload-notes').addEventListener('click', () => {
    loadNotes();
  });

  app.querySelector('#logout').addEventListener('click', async () => {
    await requestJson('POST', '/api/logout', { token });
    token = null;
    showSignedOut(app);
    showMessage(app, 'You have signed out.');
  });

  showSignedOut(app);
}

const app = document.getElementById('auth-app');
if (app) mountAuth(app);
