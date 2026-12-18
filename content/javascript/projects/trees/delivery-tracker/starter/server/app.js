// Simulated shipment API (`virtual:server`). It runs in your browser: no real
// network is used. This file is provided; you build the client.
import { createServer } from 'virtual:server';
import { SHIPMENTS } from '../shared/shipments.js';

const summary = ({ id, recipient, city, status }) => ({ id, recipient, city, status });

export function createApp() {
  const app = createServer();
  let checks = 0;

  // GET /api/shipments?q=ada → { results: [{ id, recipient, city, status }] }
  app.get('/api/shipments', (req, res) => {
    const q = String(req.query.q ?? '').trim().toLowerCase();
    if (q === 'fail') return res.status(500).json({ error: 'Search is temporarily unavailable' });
    const results = q
      ? SHIPMENTS.filter((s) => s.id.toLowerCase().includes(q) || s.recipient.toLowerCase().includes(q)).map(summary)
      : [];
    res.json({ results });
  });

  // GET /api/shipments/DT-1001 → the full shipment, plus how often it was checked.
  app.get('/api/shipments/:id', (req, res) => {
    const shipment = SHIPMENTS.find((s) => s.id === req.params.id);
    if (!shipment) return res.status(404).json({ error: `No shipment ${req.params.id}` });
    checks += 1;
    res.json({ ...shipment, checks });
  });

  return app;
}

export const app = createApp();
