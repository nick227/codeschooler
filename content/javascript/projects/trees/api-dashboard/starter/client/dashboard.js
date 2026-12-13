// Dashboard view state. dashboardState is pure: give it a request result and
// it describes what the page should show. renderDashboard draws that.

export function serviceRow(service) {
  return service.latencyMs === null
    ? `${service.name} — ${service.status}`
    : `${service.name} — ${service.status} (${service.latencyMs} ms)`;
}

export function dashboardState(result) {
  // Milestone 4: return { status, message, rows }.
  //   result null (still loading) → "loading", "Loading services…", []
  //   result not ok               → "error", "Could not load services (STATUS).", []
  //   no services                 → "empty", "No services to show.", []
  //   otherwise "ready", a message like "4 services · 1 degraded · 1 outage",
  //   and rows built with serviceRow, each paired with its status:
  //   rows: [{ text, status }]
  return { status: 'idle', message: 'Not connected yet.', rows: [] };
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
