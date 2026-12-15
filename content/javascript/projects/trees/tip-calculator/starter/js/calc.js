// Pure calculation logic. No DOM code belongs in this file, which keeps
// it easy to test and reuse.

export function calculateTotal(bill, tipRate) {
  // Return the bill with the tip added.
}

export function validateTipInputs(bill, tipRate) {
  // Return { ok: true } when both numbers are usable,
  // otherwise { ok: false, error: "invalid-bill" } or { ok: false, error: "invalid-rate" }.
}

export function tipBreakdown(bill, tipRate) {
  // Return { tip, total }.
}
