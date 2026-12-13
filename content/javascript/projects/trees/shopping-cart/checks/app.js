// Integration checks: mount the learner's real index.html with a fixed
// catalog and promo table, click Add / − / +, apply codes, and read the cart.
import { bodyHtml } from 'virtual:project';
import { mountShop } from '../js/main.js';
import { lineText } from '../js/receipt.js';
import { quantityChanges, codeResult } from './rules.js';

export { quantityChanges, codeResult, lineText };

const CATALOG = [
  { id: 'tea', name: 'Green tea', priceCents: 450 },
  { id: 'coffee', name: 'Coffee', priceCents: 375 },
  { id: 'bagel', name: 'Bagel', priceCents: 250 },
];
const CODES = { SAVE10: 10, HALFOFF: 50 };

function mount() {
  const root = document.getElementById('preview-root');
  root.innerHTML = bodyHtml();
  const app = root.querySelector('#shop-app');
  if (!app) throw new Error('index.html needs <main id="shop-app">');
  mountShop(app, { catalog: CATALOG, codes: CODES });
  return app;
}

function add(app, id, times = 1) {
  const button = app.querySelector(`#products .add[data-id="${id}"]`);
  if (!button) throw new Error(`No Add button for ${id}`);
  for (let i = 0; i < times; i += 1) button.click();
}

function step(app, id, change) {
  const button = app.querySelector(`#cart-lines button[data-id="${id}"][data-change="${change}"]`);
  if (!button) throw new Error(`No ${change > 0 ? '+' : '−'} button for ${id}`);
  button.click();
}

function applyCode(app, code) {
  const input = app.querySelector('#promo-code');
  if (!input) throw new Error('index.html needs <input id="promo-code"> inside <form id="promo-form">');
  input.value = code;
  app.querySelector('#promo-form button[type="submit"]').click();
}

function cartState(app) {
  const empty = app.querySelector('#cart-empty');
  return {
    lines: Array.from(app.querySelectorAll('#cart-lines .line-label')).map((label) => label.textContent.trim()),
    subtotal: app.querySelector('#cart-subtotal').textContent.trim(),
    total: app.querySelector('#cart-total').textContent.trim(),
    emptyShown: Boolean(empty && !empty.hidden),
  };
}

export function emptyCart() {
  return cartState(mount());
}

export function addingProducts() {
  const app = mount();
  add(app, 'tea', 2);
  add(app, 'coffee');
  return cartState(app);
}

export function plusAndMinus() {
  const app = mount();
  add(app, 'tea');
  add(app, 'bagel');
  step(app, 'tea', 1);
  step(app, 'bagel', -1);
  return cartState(app);
}

export function removingLastLine() {
  const app = mount();
  add(app, 'coffee');
  step(app, 'coffee', -1);
  return cartState(app);
}

export function promoApplied() {
  const app = mount();
  add(app, 'tea', 2);
  add(app, 'coffee');
  applyCode(app, 'save10');
  return { ...cartState(app), message: app.querySelector('#promo-message').textContent.trim() };
}

export function unknownPromo() {
  const app = mount();
  add(app, 'tea', 2);
  applyCode(app, 'FREESTUFF');
  return { total: cartState(app).total, message: app.querySelector('#promo-message').textContent.trim() };
}

export function promoKeepsApplyingAfterChanges() {
  const app = mount();
  add(app, 'tea');
  applyCode(app, 'HALFOFF');
  add(app, 'tea');
  return cartState(app).total;
}
