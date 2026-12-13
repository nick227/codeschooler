// Request validation for the incidents route. Never trust what the client
// sends: the browser form can be bypassed by anyone calling the API directly.

export const SEVERITIES = ['minor', 'major', 'critical'];

export function validateIncident(body, db) {
  const input = body && typeof body === 'object' ? body : {};
  const errors = {};
  if (typeof input.serviceId !== 'string' || !db.findService(input.serviceId)) errors.serviceId = 'unknown-service';
  const summary = typeof input.summary === 'string' ? input.summary.trim() : '';
  if (summary.length < 5) errors.summary = 'too-short';
  else if (summary.length > 120) errors.summary = 'too-long';
  if (!SEVERITIES.includes(input.severity)) errors.severity = 'invalid-severity';
  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, value: { serviceId: input.serviceId, summary, severity: input.severity } };
}
