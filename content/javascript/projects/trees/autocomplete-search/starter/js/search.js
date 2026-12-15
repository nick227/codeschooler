// Search API client and pure suggestion helpers.

export async function fetchSuggestions(query) {
  // Fetch /api/search?q=<encoded query>, throw on !res.ok, and return parsed JSON.
  return { query, results: [] };
}

/**
 * Split `text` around the first case-insensitive match of `query` so the UI
 * can wrap `match` in <mark> without innerHTML.
 */
export function splitMatch(text, query) {
  return { before: String(text), match: '', after: '' };
}

/**
 * Move the active suggestion index for ArrowDown / ArrowUp keys.
 * Returns -1 when total <= 0.
 */
export function nextHighlightIndex(current, key, total) {
  return -1;
}
