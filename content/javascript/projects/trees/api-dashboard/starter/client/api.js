import { statusClass } from '../shared/http.js';

// The client's only door to the server. fetch('/api/...') is routed to the
// simulated server; absolute URLs are blocked because there is no network.

export function buildRequest(method, path, body) {
  // Milestone 3: return { url, options } for fetch(url, options).
  //   options.method is the method in upper case.
  //   options.headers always has accept: "application/json".
  //   When body is given: add "content-type": "application/json" and set
  //   options.body to JSON.stringify(body). GET requests never have a body.
  return { url: path, options: {} };
}

export async function requestJson(method, path, body) {
  // Milestone 3: send the request and describe the outcome.
  //   Network failure (fetch rejects)  → { ok: false, status: 0, error: message }
  //   2xx response                     → { ok: true, status, data }
  //   Any other response               → { ok: false, status, error, details }
  //     where error is data.error (or the statusText) and details is data.errors.
  return { ok: false, status: 0, error: 'Not implemented yet' };
}
