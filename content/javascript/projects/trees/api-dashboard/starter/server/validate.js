// Request validation for the incidents route. Never trust what the client
// sends: the browser form can be bypassed by anyone calling the API directly.

export const SEVERITIES = ['minor', 'major', 'critical'];

export function validateIncident(body, db) {
  // Milestone 5: check body.serviceId, body.summary and body.severity.
  //   serviceId must name an existing service       → errors.serviceId = "unknown-service"
  //   summary, trimmed, must be 5–120 characters    → errors.summary = "too-short" / "too-long"
  //   severity must be one of SEVERITIES             → errors.severity = "invalid-severity"
  // Return { ok: true, value: { serviceId, summary, severity } } (summary
  // trimmed) or { ok: false, errors }.
  return { ok: false, errors: { summary: 'too-short' } };
}
