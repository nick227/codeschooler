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
  // Milestone 5: describe the POST result for #incident-message.
  //   201 → "Incident inc-1 reported."
  //   422 → the FIELD_MESSAGES for each field in result.details, joined with " "
  //   other failures → "Could not report the incident (STATUS)."
  return '';
}
