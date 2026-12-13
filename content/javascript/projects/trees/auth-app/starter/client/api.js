// Client requests to the simulated server. Complete.
// Pass a token to send it as "Authorization: Bearer <token>".

export async function requestJson(method, path, { body, token } = {}) {
  const headers = { accept: 'application/json' };
  if (body !== undefined) headers['content-type'] = 'application/json';
  if (token) headers.authorization = `Bearer ${token}`;
  let response;
  try {
    response = await fetch(path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  } catch (error) {
    return { ok: false, status: 0, error: error.message };
  }
  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }
  if (response.ok) return { ok: true, status: response.status, data };
  return { ok: false, status: response.status, error: data && data.error ? data.error : response.statusText, details: data && data.errors };
}
