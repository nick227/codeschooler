// Page helpers for the reading list. Complete.

export const FIELD_MESSAGES = {
  title: 'Enter a title (up to 100 characters).',
  author: 'Enter an author.',
  year: 'Year must be a whole number from 1450 to 2100.',
  status: 'Choose a status.',
};

export function bookLabel(book) {
  const year = book.year === null || book.year === undefined ? '' : ` (${book.year})`;
  return `${book.title} — ${book.author}${year} · ${book.status}`;
}

export function renderBooks(list, books) {
  list.replaceChildren(...books.map((book) => {
    const item = document.createElement('li');
    const label = document.createElement('span');
    label.className = 'book-label';
    label.textContent = bookLabel(book);
    const edit = document.createElement('button');
    edit.setAttribute('type', 'button');
    edit.className = 'edit';
    edit.dataset.id = book.id;
    edit.textContent = 'Edit';
    edit.setAttribute('aria-label', `Edit ${book.title}`);
    const remove = document.createElement('button');
    remove.setAttribute('type', 'button');
    remove.className = 'delete';
    remove.dataset.id = book.id;
    remove.textContent = 'Delete';
    remove.setAttribute('aria-label', `Delete ${book.title}`);
    item.append(label, edit, remove);
    return item;
  }));
}

export function listStatus(count, query) {
  if (count === 0) return 'No books found.';
  const noun = count === 1 ? 'book' : 'books';
  return query ? `${count} ${noun} matching "${query}"` : `${count} ${noun}`;
}

export function readForm(form) {
  return {
    title: form.querySelector('#book-title').value,
    author: form.querySelector('#book-author').value,
    year: form.querySelector('#book-year').value,
    status: form.querySelector('#book-status').value,
  };
}

export function fillForm(form, book) {
  form.querySelector('#book-title').value = book.title;
  form.querySelector('#book-author').value = book.author;
  form.querySelector('#book-year').value = book.year === null ? '' : String(book.year);
  form.querySelector('#book-status').value = book.status;
}

export function setFormMode(form, mode) {
  const editing = mode === 'edit';
  form.querySelector('#form-title').textContent = editing ? 'Edit book' : 'Add a book';
  form.querySelector('#save-book').textContent = editing ? 'Save changes' : 'Add book';
  form.querySelector('#cancel-edit').hidden = !editing;
  if (!editing) {
    form.querySelector('#book-title').value = '';
    form.querySelector('#book-author').value = '';
    form.querySelector('#book-year').value = '';
    form.querySelector('#book-status').value = 'to-read';
  }
}

export function showFormMessage(form, text, isError = false) {
  const message = form.querySelector('#form-message');
  message.textContent = text;
  message.className = isError ? 'form-message is-error' : 'form-message';
}
