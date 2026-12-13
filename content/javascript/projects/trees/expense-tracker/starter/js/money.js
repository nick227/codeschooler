// Amounts are stored as whole cents; format only when showing them.
export function formatCents(cents) {
  return `$${(cents / 100).toFixed(2)}`;
}
