// Rendering helpers. They change the page but never decide what the count is.

export function renderCount(output, count) {
  // Milestone 1: show the count as the output's text.
}

export function renderMessage(element, text) {
  element.textContent = text;
  element.hidden = text === '';
}
