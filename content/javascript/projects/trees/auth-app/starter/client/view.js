// Page updates for the members area. Complete.

export function showMessage(app, text, isError = false) {
  const message = app.querySelector('#auth-message');
  message.textContent = text;
  message.className = isError ? 'message is-error' : 'message';
}

export function showSignedOut(app) {
  app.dataset.view = 'signed-out';
  app.querySelector('#signed-out').hidden = false;
  app.querySelector('#signed-in').hidden = true;
  app.querySelector('#notes').replaceChildren();
  app.querySelector('#user-name').textContent = '';
}

export function showSignedIn(app, user) {
  app.dataset.view = 'signed-in';
  app.querySelector('#signed-out').hidden = true;
  app.querySelector('#signed-in').hidden = false;
  app.querySelector('#user-name').textContent = user.name;
}

export function showNotes(app, notes) {
  app.querySelector('#notes').replaceChildren(...notes.map((note) => {
    const item = document.createElement('li');
    item.textContent = note.text;
    return item;
  }));
  app.querySelector('#notes-message').textContent = notes.length === 0 ? 'No notes yet.' : '';
}

export const REGISTRATION_MESSAGES = {
  name: 'Enter your name.',
  email: 'Enter an email like you@example.com.',
  password: 'Use at least 8 characters.',
};
