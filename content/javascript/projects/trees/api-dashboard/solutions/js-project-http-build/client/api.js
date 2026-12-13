import { statusClass } from '../shared/http.js';

// The client's only door to the server. fetch('/api/...') is routed to the
// simulated server; absolute URLs are blocked because there is no network.

export function buildRequest(method, path, body) {
  const upper = String(method).toUpperCase();
  const options = { method: upper, headers: { accept: 'application/json' } };
  if (body !== undefined && upper !== 'GET') {
    options.headers['content-type'] = 'application/json';
    options.body = JSON.stringify(body);
  }
  return { url: path, options };
}

export async function requestJson(method, path, body) {
  const { url, options } = buildRequest(method, path, body);
  let response;
  try {
    response = await fetch(url, options);
  } catch (error) {
    return { ok: false, status: 0, error: error.message };
  }
  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }
  if (statusClass(response.status) === 'success') {
    return { ok: true, status: response.status, data };
  }
  return {
    ok: false,
    status: response.status,
    error: data && data.error ? data.error : response.statusText,
    details: data && data.errors ? data.errors : undefined,
  };
}
