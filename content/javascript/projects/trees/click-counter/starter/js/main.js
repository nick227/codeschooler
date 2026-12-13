import { increment, decrement, canReset, MIN, MAX } from './counter.js';
import { renderCount, renderMessage } from './view.js';

// Wires the page to the counter rules. Keeps the current count in one place.
export function mountCounter(app) {
  const output = app.querySelector('#count');
  const resetButton = app.querySelector('#reset');
  const message = app.querySelector('#message');
  let count = 0;

  function update() {
    renderCount(output, count);
    // Milestone 3: disable the reset button when there is nothing to reset.
  }

  // Milestone 2: when #increment is clicked, increase the count and update.
  // Milestone 3: when #reset is clicked, set the count back to 0 and update.

  update();
}

const app = document.getElementById('counter-app');
if (app) mountCounter(app);
