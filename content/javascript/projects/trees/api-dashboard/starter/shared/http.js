// HTTP vocabulary shared by the client and the server. Files in /shared/ can
// be imported from both sides; /client/ and /server/ cannot import each other.

export function methodIntent(method) {
  // Milestone 1: describe what an HTTP method is for (any letter case):
  //   GET → "read", POST → "create", PUT → "replace", PATCH → "update",
  //   DELETE → "delete", anything else → "unknown".
  return 'unknown';
}

export function statusClass(status) {
  // Milestone 2: group a status code by its hundreds digit:
  //   1xx "informational", 2xx "success", 3xx "redirect",
  //   4xx "client-error", 5xx "server-error".
  //   Anything that is not an integer from 100 to 599 → "invalid".
  return 'invalid';
}
