// Shared formatting helpers. Other modules import from here so every
// amount on screen is rounded and displayed the same way.

export function formatMoney(amount) {
  const cents = Math.round(amount * 100) / 100;
  return '$' + cents.toFixed(2);
}
