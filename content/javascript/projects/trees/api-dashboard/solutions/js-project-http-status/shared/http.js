// HTTP vocabulary shared by the client and the server. Files in /shared/ can
// be imported from both sides; /client/ and /server/ cannot import each other.

export function methodIntent(method) {
  const intents = { GET: 'read', POST: 'create', PUT: 'replace', PATCH: 'update', DELETE: 'delete' };
  const key = String(method ?? '').toUpperCase();
  return Object.prototype.hasOwnProperty.call(intents, key) ? intents[key] : 'unknown';
}

export function statusClass(status) {
  if (!Number.isInteger(status) || status < 100 || status > 599) return 'invalid';
  const classes = ['informational', 'success', 'redirect', 'client-error', 'server-error'];
  return classes[Math.floor(status / 100) - 1];
}
