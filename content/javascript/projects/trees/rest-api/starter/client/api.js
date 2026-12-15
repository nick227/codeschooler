export async function sendConsoleRequest({ method, path, apiKey, bodyText }) {
  const headers = {};
  if (apiKey) headers['x-api-key'] = apiKey;
  const init = { method, headers };
  if (method !== 'GET' && method !== 'DELETE' && bodyText.trim()) {
    headers['content-type'] = 'application/json';
    init.body = bodyText;
  }
  const res = await fetch(path, init);
  let data = null;
  try { data = await res.json(); } catch { data = null; }
  return { status: res.status, requestId: res.headers.get('x-request-id'), data };
}
