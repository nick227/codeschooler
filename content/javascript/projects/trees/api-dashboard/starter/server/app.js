// The simulated backend. `virtual:server` provides an Express-style router
// that runs inside your browser — it is not Node.js and has no real network.
import { createServer } from 'virtual:server';
import { methodIntent } from '../shared/http.js';
import { createDatabase } from './db.js';
import { SEED } from './seed.js';
import { validateIncident } from './validate.js';

export function createApp(db = createDatabase(SEED)) {
  const app = createServer();

  // Logs every request to the console (shown with a "server" tag).
  app.use((req, res, next) => {
    console.log(`${req.method} ${req.path} (${methodIntent(req.method)})`);
    next();
  });

  app.get('/api/services', (req, res) => {
    res.json({ services: db.listServices() });
  });

  // Milestone 3: GET /api/services/:id → { service } or 404 { error: "Service not found" }.

  // Milestone 5: GET /api/incidents → { incidents } (newest first).
  // Milestone 5: POST /api/incidents → validate, insert with status "open",
  //   apply the severity to the service, and reply 201 { incident };
  //   invalid input → 422 { error: "Invalid incident", errors }.

  return app;
}

// The workspace connects this app to fetch() calls made by client code.
export const app = createApp();
