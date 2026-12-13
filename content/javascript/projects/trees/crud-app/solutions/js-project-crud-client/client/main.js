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

  let editingId = null;

  function backToAdd() {
    editingId = null;
    setFormMode(form, 'add');
  }

  app.querySelector('#search').addEventListener('input', (event) => {
    filters.q = event.target.value.trim();
    load();
  });

  app.querySelector('#status-filter').addEventListener('change', (event) => {
    filters.status = event.target.value;
    load();
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const values = readForm(form);
    const result = editingId
      ? await requestJson('PATCH', `/api/books/${editingId}`, values)
      : await requestJson('POST', '/api/books', values);
    if (!result.ok) {
      const text = result.status === 422 && result.details
        ? Object.keys(FIELD_MESSAGES).filter((field) => result.details[field]).map((field) => FIELD_MESSAGES[field]).join(' ')
        : result.error;
      showFormMessage(form, text, true);
      return;
    }
    showFormMessage(form, `${editingId ? 'Saved' : 'Added'} "${result.data.book.title}".`);
    backToAdd();
    await load();
  });

  app.querySelector('#cancel-edit').addEventListener('click', () => {
    backToAdd();
    showFormMessage(form, '');
  });

  list.addEventListener('click', async (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    const id = button.dataset.id;
    if (button.classList.contains('edit')) {
      const result = await requestJson('GET', `/api/books/${id}`);
      if (!result.ok) {
        showFormMessage(form, result.error, true);
        return;
      }
      editingId = id;
      fillForm(form, result.data.book);
      setFormMode(form, 'edit');
      showFormMessage(form, '');
      return;
    }
    if (button.classList.contains('delete')) {
      if (button.dataset.confirm !== 'true') {
        button.dataset.confirm = 'true';
        button.textContent = 'Confirm delete';
        return;
      }
      const title = button.getAttribute('aria-label').replace(/^Delete /, '');
      const result = await requestJson('DELETE', `/api/books/${id}`);
      if (!result.ok) {
        showFormMessage(form, result.error, true);
        return;
      }
      if (editingId === id) backToAdd();
      showFormMessage(form, `Deleted "${title}".`);
      await load();
    }
  });

  setFormMode(form, 'add');
  return load();
}

const app = document.getElementById('library-app');
if (app) mountLibrary(app);
