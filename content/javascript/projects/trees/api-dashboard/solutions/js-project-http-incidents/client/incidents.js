// Incident form helpers for the client.

export const FIELD_MESSAGES = {
  serviceId: 'Choose a service.',
  summary: 'Describe the incident in 5 to 120 characters.',
  severity: 'Choose a severity.',
};

export function readIncidentForm(form) {
  return {
    serviceId: form.querySelector('#incident-service').value,
    summary: form.querySelector('#incident-summary').value,
    severity: form.querySelector('#incident-severity').value,
  };
}

// Complete: lists incidents as "inc-1 · critical · Sign-in: Logins failing".
export function renderIncidents(list, incidents, services) {
  const names = Object.fromEntries(services.map((service) => [service.id, service.name]));
  list.replaceChildren(...incidents.map((incident) => {
    const item = document.createElement('li');
    item.textContent = `${incident.id} · ${incident.severity} · ${names[incident.serviceId] ?? incident.serviceId}: ${incident.summary}`;
    return item;
  }));
}

export function incidentMessage(result) {
  if (result.ok) return `Incident ${result.data.incident.id} reported.`;
  if (result.status === 422 && result.details) {
    return Object.keys(FIELD_MESSAGES)
      .filter((field) => result.details[field])
      .map((field) => FIELD_MESSAGES[field])
      .join(' ');
  }
  return `Could not report the incident (${result.status}).`;
}
