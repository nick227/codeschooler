// Dashboard view state. dashboardState is pure: give it a request result and
// it describes what the page should show. renderDashboard draws that.

export function serviceRow(service) {
  return service.latencyMs === null
    ? `${service.name} — ${service.status}`
    : `${service.name} — ${service.status} (${service.latencyMs} ms)`;
}

export function dashboardState(result) {
  if (result === null) return { status: 'loading', message: 'Loading services…', rows: [] };
  if (!result.ok) return { status: 'error', message: `Could not load services (${result.status}).`, rows: [] };
  const services = result.data.services;
  if (services.length === 0) return { status: 'empty', message: 'No services to show.', rows: [] };
  const count = (status) => services.filter((service) => service.status === status).length;
  return {
    status: 'ready',
    message: `${services.length} services · ${count('degraded')} degraded · ${count('outage')} outage`,
    rows: services.map((service) => ({ text: serviceRow(service), status: service.status })),
  };
}

// Complete: draws a state from dashboardState.
export function renderDashboard(app, state) {
  app.dataset.state = state.status;
  app.querySelector('#status-line').textContent = state.message;
  app.querySelector('#services').replaceChildren(...state.rows.map((row) => {
    const item = document.createElement('li');
    item.dataset.status = row.status;
    item.textContent = row.text;
    return item;
  }));
}
