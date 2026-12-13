// Money is stored as whole cents so totals never pick up floating-point
// errors like 0.1 + 0.2 = 0.30000000000000004. Format only when showing it.
export function formatCents(cents) {
  return `$${(cents / 100).toFixed(2)}`;
}
