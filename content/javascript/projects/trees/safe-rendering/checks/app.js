import { renderSafeComment } from '../js/render.js';
import { parseInlineTokens } from '../js/tokens.js';
import { sanitizeUrl } from '../js/urls.js';

export function testUrlSanitization() {
  return {
    https: sanitizeUrl('https://developer.mozilla.org/docs'),
    relative: sanitizeUrl('/guides/security'),
    protoRelative: sanitizeUrl('//evil.example'),
    jsUpper: sanitizeUrl('  JavaScript:alert(1) '),
    jsControl: sanitizeUrl('java\nscript:alert(1)'),
    dataUrl: sanitizeUrl('data:text/html,<script>alert(1)</script>'),
  };
}

export function testUrlMailtoAndNulls() {
  return {
    mailto: sanitizeUrl('mailto:team@example.com'),
    empty: sanitizeUrl('   '),
    nonString: sanitizeUrl(null),
  };
}

export function testInlineTokenizer() {
  return parseInlineTokens('Use `textContent` and [MDN](https://developer.mozilla.org).');
}

export function testSafeCommentDom() {
  const feed = document.createElement('div');
  renderSafeComment(feed, {
    author: '<b>Mallory</b>',
    body: '<img src=x onerror=alert(1)> [Bad](javascript:alert(1)) [Good](https://example.com) `safe`',
  });
  const card = feed.querySelector('.comment-card');
  const links = Array.from(card.querySelectorAll('a'));
  return {
    imgCount: card.querySelectorAll('img').length,
    scriptCount: card.querySelectorAll('script').length,
    boldCount: card.querySelectorAll('b').length,
    linkCount: links.length,
    safeHref: links[0]?.getAttribute('href'),
    safeRel: links[0]?.getAttribute('rel'),
    codeText: card.querySelector('code')?.textContent,
    hasBadText: card.textContent.includes('Bad'),
    hasImgLiteral: card.textContent.includes('<img src=x onerror=alert(1)>'),
  };
}
