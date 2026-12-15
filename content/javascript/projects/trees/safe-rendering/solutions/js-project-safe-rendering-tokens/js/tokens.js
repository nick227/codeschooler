export function parseInlineTokens(text) {
  const input = String(text ?? '');
  const tokens = [];
  const pattern = /(`[^`]+`|\[[^\]]+\]\([^)]+\))/g;
  let lastIndex = 0;
  let match;

  while ((match = pattern.exec(input)) !== null) {
    if (match.index > lastIndex) {
      tokens.push({ type: 'text', value: input.slice(lastIndex, match.index) });
    }
    const chunk = match[0];
    if (chunk.startsWith('`')) {
      tokens.push({ type: 'code', value: chunk.slice(1, -1) });
    } else {
      const sep = chunk.indexOf('](');
      tokens.push({
        type: 'link',
        label: chunk.slice(1, sep),
        href: chunk.slice(sep + 2, -1),
      });
    }
    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < input.length) {
    tokens.push({ type: 'text', value: input.slice(lastIndex) });
  }
  return tokens;
}
