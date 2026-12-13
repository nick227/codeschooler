import { increment, decrement, canReset, MIN, MAX } from './counter.js';
import { renderCount, renderMessage } from './view.js';

// Wires the page to the counter rules. Keeps the current count in one place.
export function mountCounter(app) {
  const output = app.querySelector('#count');
  const resetButton = app.querySelector('#reset');
  const message = app.querySelector('#message');
  let count = 0;

  function currentStep() {
    const select = app.querySelector('#step');
    return select ? Number(select.value) : 1;
  }

  function update(text = '') {
    renderCount(output, count);
    resetButton.disabled = !canReset(count);
    renderMessage(message, text);
  }

  app.querySelector('#increment').addEventListener('click', () => {
    const next = increment(count, currentStep());
    const blocked = next === count;
    count = next;
    update(blocked ? `Maximum is ${MAX}` : '');
  });
  app.querySelector('#decrement').addEventListener('click', () => {
    const next = decrement(count, currentStep());
    const blocked = next === count;
    count = next;
    update(blocked ? `Minimum is ${MIN}` : '');
  });
  resetButton.addEventListener('click', () => {
    count = 0;
    update();
  });

  update();
}

const app = document.getElementById('counter-app');
if (app) mountCounter(app);
