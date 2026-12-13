export function calculateTotal(bill, tipRate) {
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
