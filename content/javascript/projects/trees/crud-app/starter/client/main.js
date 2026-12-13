import { requestJson } from './api.js';
import { renderBooks, listStatus, readForm, fillForm, setFormMode, showFormMessage, FIELD_MESSAGES } from './view.js';

// The reading list page: talks to the REST API and keeps the screen in sync.
export function mountLibrary(app) {
  const list = app.querySelector('#books');
  const status = app.querySelector('#list-status');
  const form = app.querySelector('#book-form');
  const filters = { q: '', status: '' };

  async function load() {
    const params = [];
    if (filters.q) params.push(`q=${encodeURIComponent(filters.q)}`);
    if (filters.status) params.push(`status=${encodeURIComponent(filters.status)}`);
    const result = await requestJson('GET', `/api/books${params.length ? `?${params.join('&')}` : ''}`);
    if (!result.ok) {
      renderBooks(list, []);
      status.textContent = `Could not load books (${result.status}).`;
      return;
    }
    renderBooks(list, result.data.books);
    status.textContent = listStatus(result.data.books.length, filters.q);
  }

  // Milestone 5: make the page interactive.
  //   #search input event and #status-filter change event → update filters, load().
  //   Form submit → POST /api/books (or PATCH /api/books/<id> while editing).
  //     Success: message 'Added "Title".' or 'Saved "Title".', back to add mode, load().
  //     422: the FIELD_MESSAGES for the failing fields joined with " " (as an error).
  //   Edit button → GET /api/books/<id>, fillForm, setFormMode(form, 'edit').
  //   Cancel → back to add mode.
  //   Delete button → first click only asks: set data-confirm="true" and the
  //     text "Confirm delete". A second click sends DELETE, shows
  //     'Deleted "Title".' and reloads.

  setFormMode(form, 'add');
  return load();
}

const app = document.getElementById('library-app');
if (app) mountLibrary(app);
