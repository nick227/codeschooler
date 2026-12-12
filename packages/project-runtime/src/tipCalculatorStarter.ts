import type { ProjectFileEntry } from './vfs'

/** Shared multi-file starter tree for the Tip Calculator Projects V2 pilot. */
export const TIP_CALCULATOR_PROJECT_ID = 'js-project-tip-calculator'

export const TIP_CALCULATOR_STARTER_FILES: ProjectFileEntry[] = [
  {
    path: '/index.html',
    content: `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Tip Calculator</title>
</head>
<body>
  <main class="app">
    <h1>Tip Calculator</h1>
    <label>
      Bill
      <input id="bill" type="number" min="0" step="0.01" value="20" />
    </label>
    <label>
      Tip rate
      <input id="tip-rate" type="number" min="0" max="1" step="0.01" value="0.2" />
    </label>
    <button id="calculate" type="button">Calculate</button>
    <p id="error" hidden></p>
    <div id="preview-root"></div>
  </main>
</body>
</html>
`,
  },
  {
    path: '/styles.css',
    content: `.app {
  max-width: 28rem;
  margin: 2rem auto;
  padding: 1.5rem;
  display: grid;
  gap: 0.85rem;
  background: #fff;
  border: 1px solid #d7ddd6;
}
label { display: grid; gap: 0.35rem; font-size: 0.95rem; }
input, button {
  font: inherit;
  padding: 0.55rem 0.7rem;
  border: 1px solid #b7c0b8;
  background: #fbfcf9;
}
button {
  cursor: pointer;
  background: #3157b7;
  color: #fff;
  border-color: #3157b7;
}
#error { color: #a8462b; margin: 0; }
#tip-receipt {
  margin: 0;
  padding: 0.85rem 1rem;
  background: #eef3ea;
  border-left: 4px solid #116b57;
}
`,
  },
  {
    path: '/js/calc.js',
    content: `export function calculateTotal(bill, tipRate) {
  // Return bill with tip included
}

export function validateTipInputs(bill, tipRate) {
  // Return { ok: true } or { ok: false, error: "invalid-bill"|"invalid-rate" }
}

export function tipBreakdown(bill, tipRate) {
  // Return { tip, total }
}

export function demoBreakdown() {
  return tipBreakdown(40, 0.25);
}

export function renderTipReceipt(bill, tipRate) {
  // Create #tip-receipt with "Tip: $… / Total: $…" and return its text
}

export function demoTipReceipt() {
  renderTipReceipt(20, 0.2);
  const el = document.getElementById("tip-receipt");
  return el ? el.textContent : null;
}
`,
  },
  {
    path: '/js/main.js',
    content: `import {
  validateTipInputs,
  tipBreakdown,
  renderTipReceipt,
} from './calc.js';

function readNumber(id) {
  const el = document.getElementById(id);
  return el ? Number(el.value) : NaN;
}

function showError(message) {
  const error = document.getElementById('error');
  const root = document.getElementById('preview-root');
  if (!error || !root) return;
  if (!message) {
    error.hidden = true;
    error.textContent = '';
    return;
  }
  error.hidden = false;
  error.textContent = message;
  root.innerHTML = '';
}

function onCalculate() {
  const bill = readNumber('bill');
  const tipRate = readNumber('tip-rate');
  const validation = validateTipInputs(bill, tipRate);
  if (!validation || validation.ok !== true) {
    showError(validation && validation.error === 'invalid-rate' ? 'Enter a tip rate between 0 and 1.' : 'Enter a valid bill amount.');
    return;
  }
  showError('');
  const root = document.getElementById('preview-root');
  if (root) root.innerHTML = '';
  tipBreakdown(bill, tipRate);
  renderTipReceipt(bill, tipRate);
}

const button = document.getElementById('calculate');
if (button) button.addEventListener('click', onCalculate);
`,
  },
]

/** Evaluation entry per Tip Calculator milestone challenge id. */
export function tipCalculatorEntryForChallenge(challengeId: string): { entryPath: string; htmlPath?: string } {
  if (challengeId === 'js-project-tip-receipt-004') {
    return { entryPath: '/js/calc.js', htmlPath: '/index.html' }
  }
  return { entryPath: '/js/calc.js' }
}
