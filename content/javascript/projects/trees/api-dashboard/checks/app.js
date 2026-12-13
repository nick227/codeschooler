// Full-stack checks: mount the learner's real index.html, let the client call
// the learner's server through the simulated fetch, and read the page.
import { bodyHtml } from 'virtual:project';
import { createServer, connect } from 'virtual:server';
import { mountDashboard } from '../client/main.js';
import { dashboardState } from '../client/dashboard.js';
import { incidentMessage } from '../client/incidents.js';
import { SEED, freshServer, postIncident, criticalIncidentChangesService, incidentsNewestFirst } from './api.js';

export { dashboardState, incidentMessage, postIncident, criticalIncidentChangesService, incidentsNewestFirst };

async function settle() {
  for (let i = 0; i < 60; i += 1) await Promise.resolve();
}

function mountPage() {
  const root = document.getElementById('preview-root');
  root.innerHTML = bodyHtml();
  const app = root.querySelector('#dashboard-app');
  if (!app) throw new Error('index.html needs <main id="dashboard-app">');
  return app;
}

function page(app) {
  return {
    state: app.getAttribute('data-state'),
    line: app.querySelector('#status-line').textContent.trim(),
    rows: Array.from(app.querySelectorAll('#services li')).map((item) => item.textContent.trim()),
  };
}

export function readyState() {
  return dashboardState({ ok: true, status: 200, data: { services: SEED.services } });
}

export async function dashboardLoads() {
  freshServer();
  const app = mountPage();
  await mountDashboard(app);
  return page(app);
}

export async function showsLoadingFirst() {
  freshServer();
  const app = mountPage();
  const pending = mountDashboard(app);
  const during = page(app).state;
  await pending;
  return { during, after: page(app).state };
}

export async function serverErrorShown() {
  const broken = createServer();
  broken.get('/api/services', (req, res) => res.status(500).json({ error: 'Database offline' }));
  connect(broken, { log: false });
  const app = mountPage();
  await mountDashboard(app);
  return page(app);
}

export async function emptyListShown() {
  const empty = createServer();
  empty.get('/api/services', (req, res) => res.json({ services: [] }));
  connect(empty, { log: false });
  const app = mountPage();
  await mountDashboard(app);
  return page(app);
}

export async function refreshShowsChanges() {
  const { db } = freshServer();
  const app = mountPage();
  await mountDashboard(app);
  db.updateService('search', { status: 'outage', latencyMs: null });
  app.querySelector('#refresh').click();
  await settle();
  return page(app);
}

function fillIncident(app, { serviceId, summary, severity }) {
  app.querySelector('#incident-service').value = serviceId;
  app.querySelector('#incident-summary').value = summary;
  app.querySelector('#incident-severity').value = severity;
  app.querySelector('#incident-form button[type="submit"]').click();
}

function incidentsPage(app) {
  const message = app.querySelector('#incident-message');
  return {
    message: message.textContent.trim(),
    isError: message.classList.contains('is-error'),
    incidents: Array.from(app.querySelectorAll('#incidents li')).map((item) => item.textContent.trim()),
  };
}

export async function formRejectsShortSummary() {
  freshServer();
  const app = mountPage();
  await mountDashboard(app);
  fillIncident(app, { serviceId: 'api', summary: 'bad', severity: 'minor' });
  await settle();
  return incidentsPage(app);
}

export async function formReportsIncident() {
  freshServer();
  const app = mountPage();
  await mountDashboard(app);
  fillIncident(app, { serviceId: 'auth', summary: '  Logins failing  ', severity: 'critical' });
  await settle();
  return {
    ...incidentsPage(app),
    summaryCleared: app.querySelector('#incident-summary').value === '',
    rows: page(app).rows,
    line: page(app).line,
  };
}
