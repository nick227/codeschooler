// Page updates only. These functions receive ready-made text.

export function renderResults(list, labels) {
  const items = labels.map((label) => {
    const item = document.createElement('li');
    item.textContent = label;
    return item;
  });
  list.replaceChildren(...items);
}

export function renderCount(element, shown, total) {
  element.textContent = `${shown} of ${total} people`;
}

export function renderEmpty(element, query) {
  const text = String(query ?? '').trim();
  element.textContent = text ? `No people match "${text}".` : '';
  element.hidden = text === '';
}
