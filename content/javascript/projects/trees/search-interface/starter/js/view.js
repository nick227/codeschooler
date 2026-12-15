// Page updates only. These functions receive ready-made text.

export function renderResults(list, labels) {
  // Replace the list's contents with one <li> per label.
}

export function renderCount(element, shown, total) {
  element.textContent = `${shown} of ${total} people`;
}

export function renderEmpty(element, query) {
  // When query is non-empty show `No people match "query".`,
  // otherwise hide the element.
  element.hidden = true;
}
