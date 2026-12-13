// Pure checks for cart and pricing rules (no DOM).
import { addItem, subtotalCents, setQuantity } from '../js/cart.js';
import { percentOff, createCartCheckout, pricingForCode } from '../js/pricing.js';

export const TEA = { id: 'tea', name: 'Green tea', priceCents: 450 };
export const COFFEE = { id: 'coffee', name: 'Coffee', priceCents: 375 };

export function addTwice() {
  return addItem(addItem([], TEA), TEA);
}

export function addTwoProducts() {
  return addItem(addItem([], TEA), COFFEE).map((line) => `${line.id}:${line.qty}`);
}

export function addLeavesCartAlone() {
  const cart = addItem([], TEA);
  const next = addItem(cart, TEA);
  return { before: cart[0].qty, after: next[0].qty, sameArray: next === cart };
}

const SAMPLE = [
  { id: 'tea', name: 'Green tea', priceCents: 450, qty: 2 },
  { id: 'coffee', name: 'Coffee', priceCents: 375, qty: 1 },
];

export function sampleSubtotal() {
  return subtotalCents(SAMPLE);
}

export function discounted(percent, cents) {
  return percentOff(percent).apply(cents);
}

export function injectedPricing() {
  const flatDollarOff = { apply: (cents) => Math.max(0, cents - 100) };
  const checkout = createCartCheckout(flatDollarOff);
  return { subtotal: checkout.subtotal(SAMPLE), total: checkout.total(SAMPLE) };
}

export function quantityChanges() {
  return {
    set: setQuantity(SAMPLE, 'tea', 5).map((line) => `${line.id}:${line.qty}`),
    removed: setQuantity(SAMPLE, 'coffee', 0).map((line) => line.id),
    original: SAMPLE.map((line) => line.qty),
  };
}

export function codeResult(code) {
  const result = pricingForCode(code, { SAVE10: 10, HALFOFF: 50 });
  return result.ok ? { ok: true, onTenDollars: result.pricing.apply(1000) } : result;
}
