import products from '../data/products.json';
import promos from '../data/promos.json';
import { addItem, setQuantity } from './cart.js';
import { createCartCheckout, noDiscount, pricingForCode } from './pricing.js';
import { renderProducts } from './catalog.js';
import { renderCart } from './receipt.js';

// Owns the cart and the current pricing, and re-renders after every change.
export function mountShop(app, { catalog = products, codes = promos } = {}) {
  const elements = {
    lines: app.querySelector('#cart-lines'),
    subtotal: app.querySelector('#cart-subtotal'),
    total: app.querySelector('#cart-total'),
    empty: app.querySelector('#cart-empty'),
  };
  let cart = [];
  let checkout = createCartCheckout(noDiscount);

  function update() {
    renderCart(elements, cart, checkout);
  }

  renderProducts(app.querySelector('#products'), catalog);

  app.querySelector('#products').addEventListener('click', (event) => {
    const button = event.target.closest('.add');
    if (!button) return;
    const product = catalog.find((item) => item.id === button.dataset.id);
    if (!product) return;
    cart = addItem(cart, product);
    update();
  });
  elements.lines.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-change]');
    if (!button) return;
    const line = cart.find((item) => item.id === button.dataset.id);
    if (!line) return;
    cart = setQuantity(cart, line.id, line.qty + Number(button.dataset.change));
    update();
  });

  const promoMessage = app.querySelector('#promo-message');
  app.querySelector('#promo-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const code = app.querySelector('#promo-code').value;
    const result = pricingForCode(code, codes);
    if (!result.ok) {
      promoMessage.textContent = `"${code.trim()}" is not a valid code.`;
      update();
      return;
    }
    checkout = createCartCheckout(result.pricing);
    promoMessage.textContent = code.trim() ? `${code.trim().toUpperCase()} applied.` : '';
    update();
  });

  update();
}

const app = document.getElementById('shop-app');
if (app) mountShop(app);
