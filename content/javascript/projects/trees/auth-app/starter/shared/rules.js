// Credential rules shared by the client (instant feedback) and the server
// (the real gatekeeper — the server must check again, because anyone can call
// the API without using this page).

export function normalizeEmail(email) {
  // Trim spaces and lower-case, so "Ada@Example.com " and
  // "ada@example.com" are the same account. Non-strings become "".
  return email;
}

export function validateRegistration({ name, email, password }) {
  // Return { ok: true } or { ok: false, errors } where errors has:
  //   name: "required"          — name is blank after trimming
  //   email: "invalid-email"    — normalised email lacks exactly one "@" with text on both sides
  //   password: "too-short"     — password (not trimmed) has fewer than 8 characters
  return { ok: true };
}
