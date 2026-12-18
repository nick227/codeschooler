// Simulated shipment API (`virtual:server`). It runs in your browser: no real
// network is used. This file is provided; you build the client.
import { createServer } from 'virtual:server';
import { SHIPMENTS } from '../shared/shipments.js';

const summary = ({ id, recipient, city, status }) => ({ id, recipient, city, status });

export function createApp() {
  const app = createServer();

  // GET /api/shipments?q=ada → { results: [{ id, recipient, city, status }] }
  // The query "fail" returns a 500 error, so you can see the error state.
  app.get('/api/shipments', (req, res) => {
    const q = String(req.query.q ?? '').trim().toLowerCase();
    if (q === 'fail') return res.status(500).json({ error: 'Search is temporarily unavailable' });
    const results = q
      ? SHIPMENTS.filter((s) => s.id.toLowerCase().includes(q) || s.recipient.toLowerCase().includes(q)).map(summary)
      : [];
    res.json({ results });
  });

  // GET /api/shipments/DT-1001 → the full shipment and the time it was checked.
  app.get('/api/shipments/:id', (req, res) => {
    const shipment = SHIPMENTS.find((s) => s.id === req.params.id);
    if (!shipment) return res.status(404).json({ error: `No shipment ${req.params.id}` });
    res.json({ ...shipment, checkedAt: new Date().toISOString() });
  });

  return app;
}

export const app = createApp();
