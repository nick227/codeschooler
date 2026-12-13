// Integration checks: mount the learner's real index.html, click the buttons,
// and read what the page shows.
import { bodyHtml } from 'virtual:project';
import { mountCounter } from '../js/main.js';
import { renderCount } from '../js/view.js';
import { increment, decrement, canReset } from '../js/counter.js';

export { increment, decrement, canReset };

function mount() {
  const root = document.getElementById('preview-root');
  root.innerHTML = bodyHtml();
  const app = root.querySelector('#counter-app');
  if (!app) throw new Error('index.html needs <main id="counter-app">');
  mountCounter(app);
  return app;
}

function click(app, selector, times = 1) {
  const button = app.querySelector(selector);
  if (!button) throw new Error('index.html is missing ' + selector);
  for (let i = 0; i < times; i += 1) {
    if (!button.disabled) button.click();
  }
}

const shown = (app) => app.querySelector('#count').textContent.trim();

export function startsAtZero() {
  return shown(mount());
}

export function rendersLatest(first, second) {
  const output = document.createElement('output');
  renderCount(output, first);
  renderCount(output, second);
  return output.textContent;
}

export function clicksShow(times) {
  const app = mount();
  click(app, '#increment', times);
  return shown(app);
}

export function resetAfterClicks() {
  const app = mount();
  click(app, '#increment', 3);
  click(app, '#reset');
  return { shown: shown(app), resetDisabled: app.querySelector('#reset').disabled === true };
}

export function resetEnabledAfterClick() {
  const app = mount();
  const before = app.querySelector('#reset').disabled === true;
  click(app, '#increment');
  return { before, after: app.querySelector('#reset').disabled === true };
}

function chooseStep(app, value) {
  const select = app.querySelector('#step');
  if (!select) throw new Error('index.html needs <select id="step">');
  select.value = String(value);
  select.dispatchEvent(new Event('change', { bubbles: true }));
}

const messageText = (app) => {
  const message = app.querySelector('#message');
  return message && !message.hidden ? message.textContent.trim() : '';
};

export function stepFiveTwice() {
  const app = mount();
  chooseStep(app, 5);
  click(app, '#increment', 2);
  return shown(app);
}

export function decrementAtZero() {
  const app = mount();
  click(app, '#decrement');
  return { shown: shown(app), message: messageText(app) };
}

export function stopsAtMaximum() {
  const app = mount();
  chooseStep(app, 10);
  click(app, '#increment', 11);
  return { shown: shown(app), message: messageText(app) };
}

export function messageClearsAfterValidClick() {
  const app = mount();
  click(app, '#decrement');
  click(app, '#increment');
  return { shown: shown(app), message: messageText(app) };
}
