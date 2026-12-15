import { subtotalCents } from './cart.js';

// Pricing strategies. A strategy is any object with apply(cents) → cents.
// The checkout receives one, so new discounts never change checkout code.

export const noDiscount = { apply: (cents) => cents };

export function percentOff(percent) {
  // A strategy that takes percent% off, rounded to whole cents.
  return noDiscount;
}

export function createCartCheckout(pricing) {
  // Return { subtotal(cart), total(cart) } where total applies
  // the pricing strategy to the subtotal.
  return {
    subtotal: () => 0,
    total: () => 0,
  };
}

export function pricingForCode(code, promos) {
  // A blank code → { ok: true, pricing: noDiscount }.
  // A known code (case-insensitive) → { ok: true, pricing: percentOff(promos[CODE]) }.
  // Anything else → { ok: false, error: "unknown-code" }.
  return { ok: true, pricing: noDiscount };
}
