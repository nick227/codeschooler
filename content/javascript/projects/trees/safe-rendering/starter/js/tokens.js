// Parse untrusted text into plain text, `code`, and [label](href) tokens without HTML parsing.

export function parseInlineTokens(text) {
  // Return an array of { type: 'text', value }, { type: 'code', value }, or { type: 'link', label, href }.
  return [{ type: 'text', value: String(text ?? '') }];
}
