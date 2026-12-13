import { summary } from './format.js';

export function render(app, items) {
  app.querySelector('#items').replaceChildren(...items.map((text) => {
    const item = document.createElement('li');
    item.textContent = text;
    return item;
  }));
  app.querySelector('#summary').textContent = summary(items.length);
}
