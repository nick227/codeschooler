// Prebuilt request console client. Learners focus on /server/*.
import { sendConsoleRequest } from './api.js';
import { formatStatusPill } from './format.js';

export function mountConsole(root) {
  const form = root.querySelector('#request-form');
  const methodEl = root.querySelector('#req-method');
  const pathEl = root.querySelector('#req-path');
  const keyEl = root.querySelector('#req-key');
  const bodyEl = root.querySelector('#req-body');
  const statusEl = root.querySelector('#res-status');
  const outEl = root.querySelector('#res-output');

  root.querySelectorAll('.preset-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      methodEl.value = btn.dataset.method || 'GET';
      pathEl.value = btn.dataset.path || '/api/issues';
      bodyEl.value = btn.dataset.body || '';
    });
  });

  form?.addEventListener('submit', async (event) => {
    event.preventDefault();
    statusEl.textContent = 'Sending...';
    const result = await sendConsoleRequest({
      method: methodEl.value,
      path: pathEl.value,
      apiKey: keyEl.value,
      bodyText: bodyEl.value,
    });
    statusEl.textContent = formatStatusPill(result.status, result.requestId);
    outEl.textContent = JSON.stringify(result.data, null, 2);
  });
}

if (typeof document !== 'undefined') {
  const app = document.querySelector('#api-console');
  if (app) mountConsole(app);
}
