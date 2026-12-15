// Prebuilt Security Sandbox UI. Learners implement urls.js, tokens.js, and render.js.
import { renderSafeComment } from './render.js';

export function mountSecurityApp(root) {
  const form = root.querySelector('#comment-form');
  const authorEl = root.querySelector('#author-input');
  const bodyEl = root.querySelector('#body-input');
  const feedEl = root.querySelector('#comment-feed');

  root.querySelectorAll('.preset-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      authorEl.value = btn.dataset.author || 'Guest';
      bodyEl.value = btn.dataset.body || '';
    });
  });

  form?.addEventListener('submit', (e) => {
    e.preventDefault();
    renderSafeComment(feedEl, {
      author: authorEl.value.trim() || 'Guest',
      body: bodyEl.value,
    });
  });

  renderSafeComment(feedEl, {
    author: authorEl.value.trim() || 'Ada',
    body: bodyEl.value,
  });
}

if (typeof document !== 'undefined') {
  const app = document.querySelector('#security-app');
  if (app) mountSecurityApp(app);
}
