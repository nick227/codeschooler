import { subtotalCents } from './cart.js';

// Pricing strategies. A strategy is any object with apply(cents) → cents.
// The checkout receives one, so new discounts never change checkout code.

export const noDiscount = { apply: (cents) => cents };

export function percentOff(percent) {
  return { apply: (cents) => Math.round((cents * (100 - percent)) / 100) };
}

export function createCartCheckout(pricing) {
  return {
    subtotal: (cart) => subtotalCents(cart),
    total: (cart) => pricing.apply(subtotalCents(cart)),
  };
}

export function pricingForCode(code, promos) {
  const clean = String(code ?? '').trim().toUpperCase();
  if (clean === '') return { ok: true, pricing: noDiscount };
  if (!Object.prototype.hasOwnProperty.call(promos, clean)) return { ok: false, error: 'unknown-code' };
  return { ok: true, pricing: percentOff(promos[clean]) };
}
