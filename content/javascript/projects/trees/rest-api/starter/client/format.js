export function formatStatusPill(status, requestId) {
  return `HTTP ${status}${requestId ? ' · ' + requestId : ''}`;
}
