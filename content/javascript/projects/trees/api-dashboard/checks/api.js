// Client ↔ simulated server checks without the DOM. Each check connects a
// fresh server app with known data, so checks never depend on each other.
import { connect, request } from 'virtual:server';
import { createApp } from '../server/app.js';
import { createDatabase } from '../server/db.js';
import { buildRequest, requestJson } from '../client/api.js';

export { buildRequest };

export const SEED = {
  services: [
    { id: 'api', name: 'Public API', status: 'operational', latencyMs: 120 },
    { id: 'auth', name: 'Sign-in', status: 'degraded', latencyMs: 480 },
    { id: 'search', name: 'Search', status: 'operational', latencyMs: 95 },
    { id: 'payments', name: 'Payments', status: 'outage', latencyMs: null },
  ],
};

export function freshServer() {
  const db = createDatabase(SEED);
  const app = createApp(db);
  connect(app, { log: false });
  return { app, db };
}

export async function listServices() {
  freshServer();
  const result = await requestJson('GET', '/api/services');
  return { ok: result.ok, status: result.status, ids: result.ok ? result.data.services.map((service) => service.id) : null };
}

export async function serviceDetail(id) {
  freshServer();
  const result = await requestJson('GET', `/api/services/${id}`);
  return result.ok ? { ok: true, status: result.status, name: result.data.service.name } : { ok: false, status: result.status, error: result.error };
}

export async function absoluteUrlBlocked() {
  freshServer();
  const result = await requestJson('GET', 'https://example.com/api/services');
  return { ok: result.ok, status: result.status };
}

export async function postIncident(body) {
  const { app } = freshServer();
  const response = await request(app, 'POST', '/api/incidents', body);
  return { status: response.status, body: response.body };
}

export async function criticalIncidentChangesService() {
  const { app } = freshServer();
  await request(app, 'POST', '/api/incidents', { serviceId: 'search', summary: 'Results are empty', severity: 'critical' });
  const service = await request(app, 'GET', '/api/services/search');
  return service.body.service.status;
}

export async function incidentsNewestFirst() {
  const { app } = freshServer();
  await request(app, 'POST', '/api/incidents', { serviceId: 'api', summary: 'Slow responses', severity: 'minor' });
  await request(app, 'POST', '/api/incidents', { serviceId: 'auth', summary: 'Logins failing', severity: 'major' });
  const list = await request(app, 'GET', '/api/incidents');
  return list.body.incidents.map((incident) => incident.id);
}

export async function clientPostRoundTrip() {
  freshServer();
  const result = await requestJson('POST', '/api/incidents', { serviceId: 'api', summary: 'x', severity: 'minor' });
  return { ok: result.ok, status: result.status, error: result.error, details: result.details };
}
