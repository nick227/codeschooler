export const ALLOWED_PROTOCOLS = ['http:', 'https:', 'mailto:'];

export function sanitizeUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return null;
  const cleaned = rawUrl.replace(/[\u0000-\u001f\u007f]/g, '').trim();
  if (!cleaned) return null;
  if (cleaned.startsWith('/') && !cleaned.startsWith('//')) {
    return cleaned;
  }
  const schemeMatch = cleaned.match(/^([a-zA-Z][a-zA-Z0-9+.-]*:)/);
  if (!schemeMatch) return null;
  const protocol = schemeMatch[1].toLowerCase();
  if (!ALLOWED_PROTOCOLS.includes(protocol)) return null;
  return cleaned;
}
