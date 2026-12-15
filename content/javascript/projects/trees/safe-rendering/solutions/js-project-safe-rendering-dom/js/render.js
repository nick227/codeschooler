import { parseInlineTokens } from './tokens.js';
import { sanitizeUrl } from './urls.js';

export function renderSafeComment(container, { author, body }) {
  const card = document.createElement('article');
  card.className = 'comment-card';

  const authorEl = document.createElement('p');
  authorEl.className = 'comment-card__author';
  authorEl.textContent = String(author ?? 'Guest');

  const bodyEl = document.createElement('p');
  bodyEl.className = 'comment-card__body';

  for (const token of parseInlineTokens(body)) {
    if (token.type === 'code') {
      const code = document.createElement('code');
      code.textContent = token.value;
      bodyEl.appendChild(code);
    } else if (token.type === 'link') {
      const safeHref = sanitizeUrl(token.href);
      if (safeHref) {
        const link = document.createElement('a');
        link.setAttribute('href', safeHref);
        link.textContent = token.label;
        link.setAttribute('target', '_blank');
        link.setAttribute('rel', 'noopener noreferrer');
        bodyEl.appendChild(link);
      } else {
        bodyEl.appendChild(document.createTextNode(token.label));
      }
    } else {
      bodyEl.appendChild(document.createTextNode(token.value));
    }
  }

  card.appendChild(authorEl);
  card.appendChild(bodyEl);
  container.appendChild(card);
  return card;
}
