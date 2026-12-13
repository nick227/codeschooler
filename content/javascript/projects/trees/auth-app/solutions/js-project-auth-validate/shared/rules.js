// Credential rules shared by the client (instant feedback) and the server
// (the real gatekeeper — the server must check again, because anyone can call
// the API without using this page).

export function normalizeEmail(email) {
  return typeof email === 'string' ? email.trim().toLowerCase() : '';
}

export function validateRegistration({ name, email, password }) {
  const errors = {};
  if (typeof name !== 'string' || name.trim() === '') errors.name = 'required';
  const parts = normalizeEmail(email).split('@');
  if (parts.length !== 2 || parts[0] === '' || parts[1] === '') errors.email = 'invalid-email';
  if (typeof password !== 'string' || password.length < 8) errors.password = 'too-short';
  return Object.keys(errors).length === 0 ? { ok: true } : { ok: false, errors };
}
