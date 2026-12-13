import { requestJson } from './api.js';
import { dashboardState, renderDashboard } from './dashboard.js';
import { readIncidentForm, renderIncidents, incidentMessage } from './incidents.js';

// Loads data from the simulated server and keeps the page up to date.
export function mountDashboard(app) {
  async function refresh() {
    renderDashboard(app, dashboardState(null));
    const result = await requestJson('GET', '/api/services');
    renderDashboard(app, dashboardState(result));
    return result;
  }

  app.querySelector('#refresh').addEventListener('click', () => {
    refresh();
  });

  const form = app.querySelector('#incident-form');
  const message = app.querySelector('#incident-message');

  async function loadIncidents(services) {
    const result = await requestJson('GET', '/api/incidents');
    if (result.ok) renderIncidents(app.querySelector('#incidents'), result.data.incidents, services);
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const result = await requestJson('POST', '/api/incidents', readIncidentForm(form));
    message.textContent = incidentMessage(result);
    message.className = result.ok ? 'incident-message' : 'incident-message is-error';
    if (!result.ok) return;
    form.querySelector('#incident-summary').value = '';
    const services = await refresh();
    await loadIncidents(services.ok ? services.data.services : []);
  });

  return refresh();
}

const app = document.getElementById('dashboard-app');
if (app) mountDashboard(app);
