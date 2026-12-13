// Book rules shared by the client and the server.

export const STATUSES = ['to-read', 'reading', 'done'];

export function validateBook(input) {
  const source = input ?? {};
  const errors = {};
  const title = typeof source.title === 'string' ? source.title.trim() : '';
  if (title === '') errors.title = 'required';
  else if (title.length > 100) errors.title = 'too-long';
  const author = typeof source.author === 'string' ? source.author.trim() : '';
  if (author === '') errors.author = 'required';
  let year = null;
  if (source.year !== undefined && source.year !== null && String(source.year).trim() !== '') {
    year = Number(source.year);
    if (!Number.isInteger(year) || year < 1450 || year > 2100) errors.year = 'invalid-year';
  }
  const status = source.status === undefined || source.status === '' ? 'to-read' : source.status;
  if (!STATUSES.includes(status)) errors.status = 'invalid-status';
  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, value: { title, author, year, status } };
}
