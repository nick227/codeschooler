// Express-style middleware for tracing and API-key protection.

export function requestTracer(logEntries = []) {
  let seq = 1;
  return (req, res, next) => {
    // Assign `x-request-id` (`req-1`, `req-2`, ...), push `{ id, method, path }`, and call next().
    next();
  };
}

export function requireApiKey(expectedKey = 'dev-key-1') {
  return (req, res, next) => {
    // Check `req.headers['x-api-key']`. If missing or mismatched, reply 401
    // with `{ error: 'Unauthorized: invalid API key' }`; otherwise call next().
    next();
  };
}
