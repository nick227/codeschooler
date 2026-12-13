// Rendering helpers. They change the page but never decide what the count is.

export function renderCount(output, count) {
  output.textContent = String(count);
}

export function renderMessage(element, text) {
  element.textContent = text;
  element.hidden = text === '';
}
