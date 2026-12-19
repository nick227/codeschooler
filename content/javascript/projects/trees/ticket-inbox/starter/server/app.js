// Simulated helpdesk API (`virtual:server`). It runs in your browser: no real
// network is used. This file is provided; you build the client.
import { createServer } from 'virtual:server';
import { TICKETS } from '../shared/tickets.js';

export function createApp() {
  const app = createServer();
  // Each app keeps its own copy, so assigning a ticket never changes the seed data.
  const tickets = TICKETS.map((ticket) => ({ ...ticket }));
  const find = (id) => tickets.find((ticket) => ticket.id === id);

  // GET /api/tickets → { tickets: [...] }, exactly as stored, old records included.
  app.get('/api/tickets', (req, res) => {
    res.json({ tickets });
  });

  // POST /api/tickets/T-101/assign { assignee } → the updated ticket.
  app.post('/api/tickets/:id/assign', (req, res) => {
    const ticket = find(req.params.id);
    if (!ticket) return res.status(404).json({ error: `No ticket ${req.params.id}` });
    const assignee = String(req.body?.assignee ?? '').trim();
    if (!assignee) return res.status(400).json({ error: 'An assignee is required' });
    if (ticket.status === 'resolved') return res.status(409).json({ error: 'Resolved tickets cannot be reassigned' });
    Object.assign(ticket, { status: 'assigned', assignee });
    res.json(ticket);
  });

  // POST /api/tickets/T-102/resolve { resolution } → the updated ticket.
  app.post('/api/tickets/:id/resolve', (req, res) => {
    const ticket = find(req.params.id);
    if (!ticket) return res.status(404).json({ error: `No ticket ${req.params.id}` });
    const resolution = String(req.body?.resolution ?? '').trim();
    if (!resolution) return res.status(400).json({ error: 'Describe how the ticket was resolved' });
    if (ticket.status !== 'assigned') return res.status(409).json({ error: 'Assign the ticket before resolving it' });
    Object.assign(ticket, { status: 'resolved', resolution });
    res.json(ticket);
  });

  return app;
}

export const app = createApp();
