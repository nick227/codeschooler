// Pure calculation logic. No DOM code belongs in this file, which keeps
// it easy to test and reuse.

export function calculateTotal(bill, tipRate) {
  return bill + bill * tipRate;
}

export function validateTipInputs(bill, tipRate) {
  if (!Number.isFinite(bill) || bill < 0) {
    return { ok: false, error: 'invalid-bill' };
  }
  if (!Number.isFinite(tipRate) || tipRate < 0 || tipRate > 1) {
    return { ok: false, error: 'invalid-rate' };
  }
  return { ok: true };
}

export function tipBreakdown(bill, tipRate) {
  const tip = bill * tipRate;
  return { tip, total: calculateTotal(bill, tipRate) };
}

export function validatePeople(people) {
  return Number.isInteger(people) && people >= 1;
}

export function splitTotal(total, people) {
  return Math.round((total / people) * 100) / 100;
}
