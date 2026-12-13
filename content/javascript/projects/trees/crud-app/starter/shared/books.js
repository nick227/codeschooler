// Book rules shared by the client and the server.

export const STATUSES = ['to-read', 'reading', 'done'];

export function validateBook(input) {
  // Milestone 1: turn raw input into a clean record, or explain what is wrong.
  //   title:  trimmed, required ("required"), at most 100 characters ("too-long")
  //   author: trimmed, required ("required")
  //   year:   optional — undefined, null or "" become null; otherwise it must be
  //           a whole number from 1450 to 2100 (numeric strings are fine) ("invalid-year")
  //   status: optional — defaults to "to-read"; otherwise one of STATUSES ("invalid-status")
  // Return { ok: true, value: { title, author, year, status } } or
  // { ok: false, errors }.
  return { ok: true, value: input };
}
