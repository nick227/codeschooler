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

  app.get('/api/services/:id', (req, res) => {
    const service = db.findService(req.params.id);
    if (!service) {
      res.status(404).json({ error: 'Service not found' });
      return;
    }
    res.json({ service });
  });

  app.get('/api/incidents', (req, res) => {
    res.json({ incidents: db.listIncidents() });
  });

  app.post('/api/incidents', (req, res) => {
    const result = validateIncident(req.body, db);
    if (!result.ok) {
      res.status(422).json({ error: 'Invalid incident', errors: result.errors });
      return;
    }
    const incident = db.insertIncident({ ...result.value, status: 'open' });
    const impact = { major: 'degraded', critical: 'outage' }[incident.severity];
    if (impact) db.updateService(incident.serviceId, { status: impact });
    res.status(201).json({ incident });
  });

  return app;
}

// The workspace connects this app to fetch() calls made by client code.
export const app = createApp();
