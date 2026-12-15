// URL protocol allowlisting. Reject javascript:, data:, vbscript:, and control-char tricks.

export const ALLOWED_PROTOCOLS = ['http:', 'https:', 'mailto:'];

export function sanitizeUrl(rawUrl) {
  // Allow safe relative paths (/...) or http:/https:/mailto: URLs; return null otherwise.
  return null;
}
