// Pure calculation logic. No DOM code belongs in this file, which keeps
// it easy to test and reuse.

export function calculateTotal(bill, tipRate) {
  // Milestone 1: return the bill with the tip added.
}

export function validateTipInputs(bill, tipRate) {
  // Milestone 2: return { ok: true } when both numbers are usable,
  // otherwise { ok: false, error: "invalid-bill" } or { ok: false, error: "invalid-rate" }.
}

export function tipBreakdown(bill, tipRate) {
  // Milestone 3: return { tip, total }.
}
