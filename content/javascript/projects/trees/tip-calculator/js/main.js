import {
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
