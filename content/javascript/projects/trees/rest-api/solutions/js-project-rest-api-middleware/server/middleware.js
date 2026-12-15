export function requestTracer(logEntries = []) {
  let seq = 1;
  return (req, res, next) => {
    const id = `req-${seq++}`;
    res.set('x-request-id', id);
    logEntries.push({ id, method: req.method, path: req.path });
    next();
  };
}

export function requireApiKey(expectedKey = 'dev-key-1') {
  return (req, res, next) => {
    const provided = req.headers?.['x-api-key'];
    if (!provided || provided !== expectedKey) {
      res.status(401).json({ error: 'Unauthorized: invalid API key' });
      return;
    }
    next();
  };
}
