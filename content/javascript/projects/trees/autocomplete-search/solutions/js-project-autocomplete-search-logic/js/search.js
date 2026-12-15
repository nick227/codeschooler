// Search API client and pure suggestion helpers.

export async function fetchSuggestions(query) {
  const trimmed = String(query ?? '').trim();
  if (!trimmed) return { query: '', results: [] };
  const res = await fetch(`/api/search?q=${encodeURIComponent(trimmed)}`);
  if (!res.ok) {
    throw new Error(`Search failed (${res.status})`);
  }
  return res.json();
}

export function splitMatch(text, query) {
  const source = String(text ?? '');
  const needle = String(query ?? '').trim();
  if (!needle) return { before: source, match: '', after: '' };
  const index = source.toLowerCase().indexOf(needle.toLowerCase());
  if (index === -1) return { before: source, match: '', after: '' };
  return {
    before: source.slice(0, index),
    match: source.slice(index, index + needle.length),
    after: source.slice(index + needle.length),
  };
}

export function nextHighlightIndex(current, key, total) {
  if (!Number.isFinite(total) || total <= 0) return -1;
  if (key === 'ArrowDown') {
    return current < 0 || current >= total - 1 ? 0 : current + 1;
  }
  if (key === 'ArrowUp') {
    return current <= 0 ? total - 1 : current - 1;
  }
  return current;
}
