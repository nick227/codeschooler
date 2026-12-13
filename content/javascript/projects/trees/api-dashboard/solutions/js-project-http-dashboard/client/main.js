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

  // Milestone 5: on #incident-form submit, POST the form values to
  // /api/incidents, show incidentMessage(result) in #incident-message (add
  // the class "is-error" when it failed), clear the summary on success, and
  // reload the services and the incident list.

  return refresh();
}

const app = document.getElementById('dashboard-app');
if (app) mountDashboard(app);
